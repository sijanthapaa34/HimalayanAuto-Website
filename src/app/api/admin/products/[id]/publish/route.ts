// Publish-state transitions for products: PUBLISH | UNPUBLISH | ARCHIVE.
// Dedicated 'products.publish' permission — editors cannot self-publish.

import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { json, jsonError, readJson, requireStaff } from '@/lib/api-utils';
import { can } from '@/lib/rbac';
import { toAdminProduct } from '@/lib/serialize';
import { invalidatePublicCache } from '@/lib/cache';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  action: z.enum(['PUBLISH', 'UNPUBLISH', 'ARCHIVE']),
});

const ACTION_TO_STATUS: Record<'PUBLISH' | 'UNPUBLISH' | 'ARCHIVE', string> = {
  PUBLISH: 'PUBLISHED',
  UNPUBLISH: 'UNPUBLISHED',
  ARCHIVE: 'ARCHIVED',
};

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireStaff(req, 'products.publish');
    if (!auth.ok) return auth.response;
    const { staff } = auth;

    const { id } = await params;
    const row = await db.product.findUnique({ where: { id } });
    if (!row) return jsonError('Product not found', 404);

    const parsed = bodySchema.safeParse(await readJson(req));
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? 'Invalid request body', 400);
    }
    const { action } = parsed.data;

    const updated = await db.product.update({
      where: { id: row.id },
      data: { publishStatus: ACTION_TO_STATUS[action] },
    });

    await logAudit({
      staffName: staff.name,
      staffRole: staff.role,
      action,
      entityType: 'Product',
      entityId: row.id,
      entityLabel: `${row.sku} — ${row.name}`,
      details: `publishStatus: ${row.publishStatus} → ${updated.publishStatus}`,
    });
    invalidatePublicCache();

    return json({ product: toAdminProduct(updated, can(staff.role, 'cost.view')) });
  } catch (error) {
    console.error('POST /api/admin/products/[id]/publish failed:', error);
    return jsonError('Internal server error', 500);
  }
}
