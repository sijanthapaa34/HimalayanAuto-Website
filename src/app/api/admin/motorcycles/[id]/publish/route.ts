// Publish-state transitions for motorcycles: PUBLISH | UNPUBLISH | ARCHIVE.
// Dedicated 'motorcycles.publish' permission — editors cannot self-publish.

import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { json, jsonError, readJson, requireStaff } from '@/lib/api-utils';
import { toAdminMotorcycle } from '@/lib/serialize';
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
    const auth = await requireStaff(req, 'motorcycles.publish');
    if (!auth.ok) return auth.response;
    const { staff } = auth;

    const { id } = await params;
    const row = await db.motorcycle.findUnique({ where: { id } });
    if (!row) return jsonError('Motorcycle not found', 404);

    const parsed = bodySchema.safeParse(await readJson(req));
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? 'Invalid request body', 400);
    }
    const { action } = parsed.data;

    const updated = await db.motorcycle.update({
      where: { id: row.id },
      data: { publishStatus: ACTION_TO_STATUS[action] },
    });

    await logAudit({
      staffName: staff.name,
      staffRole: staff.role,
      action,
      entityType: 'Motorcycle',
      entityId: row.id,
      entityLabel: row.name,
      details: `publishStatus: ${row.publishStatus} → ${updated.publishStatus}`,
    });
    invalidatePublicCache();

    return json({ motorcycle: toAdminMotorcycle(updated) });
  } catch (error) {
    console.error('POST /api/admin/motorcycles/[id]/publish failed:', error);
    return jsonError('Internal server error', 500);
  }
}
