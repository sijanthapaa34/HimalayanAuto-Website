// Admin accessories & parts: list + create. Cost/supplier fields are only
// returned to roles holding 'cost.view'. Creating with qtyOnHand > 0 also
// writes the opening RECEIVE stock movement in the same transaction.

import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { json, jsonError, readJson, requireStaff } from '@/lib/api-utils';
import { can } from '@/lib/rbac';
import { PUBLISH_STATUSES } from '@/lib/public-status';
import { slugify, toAdminProduct } from '@/lib/serialize';
import { invalidatePublicCache } from '@/lib/cache';
import { logAudit } from '@/lib/audit';
import type { AdminProduct } from '@/lib/types';

export const dynamic = 'force-dynamic';

const productBodySchema = z.object({
  kind: z.enum(['ACCESSORY', 'PART']),
  sku: z.string().trim().min(3, 'SKU must be at least 3 characters'),
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  slug: z.string().max(100).optional(),
  category: z.string().trim().min(1, 'Category is required'),
  description: z.string().default(''),
  image: z.string().default(''),
  priceNpr: z.number().positive('Price must be greater than 0'),
  costNpr: z.number().min(0).default(0),
  supplier: z.string().trim().max(200).optional(),
  qtyOnHand: z.number().int().min(0).default(0),
  minStock: z.number().int().min(0).default(0),
  compatibleWith: z.array(z.string()).default([]),
  featured: z.boolean().default(false),
  barcode: z.string().trim().max(100).optional(),
  publishStatus: z.enum(PUBLISH_STATUSES).optional(),
});

/** First free slug derived from `base` (collision → -2, -3, …). */
async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
  let candidate = base;
  let n = 1;
  for (;;) {
    const existing = await db.product.findUnique({ where: { slug: candidate } });
    if (!existing || existing.id === excludeId) return candidate;
    n += 1;
    candidate = `${base}-${n}`;
  }
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireStaff(req, 'products.view');
    if (!auth.ok) return auth.response;
    const { staff } = auth;

    const sp = req.nextUrl.searchParams;
    const kind = sp.get('kind') || undefined;
    const publishStatus = sp.get('publishStatus') || undefined;
    const q = sp.get('q')?.trim().toLowerCase() || '';

    const rows = await db.product.findMany({
      where: {
        ...(kind ? { kind } : {}),
        ...(publishStatus ? { publishStatus } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });

    const includeCost = can(staff.role, 'cost.view');
    const products: AdminProduct[] = rows
      .filter((r) => (q ? `${r.name} ${r.sku} ${r.category}`.toLowerCase().includes(q) : true))
      .map((r) => toAdminProduct(r, includeCost));

    return json({ products });
  } catch (error) {
    console.error('GET /api/admin/products failed:', error);
    return jsonError('Internal server error', 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireStaff(req, 'products.edit');
    if (!auth.ok) return auth.response;
    const { staff } = auth;

    const parsed = productBodySchema.safeParse(await readJson(req));
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? 'Invalid request body', 400);
    }
    const data = parsed.data;

    if (data.publishStatus && data.publishStatus !== 'DRAFT' && !can(staff.role, 'products.publish')) {
      return jsonError('You do not have permission to publish products', 403);
    }

    const existingSku = await db.product.findUnique({ where: { sku: data.sku } });
    if (existingSku) return jsonError('SKU already exists', 409);

    const slug = await uniqueSlug(slugify(data.slug || data.name));

    const row = await db.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          kind: data.kind,
          sku: data.sku,
          name: data.name,
          slug,
          category: data.category,
          description: data.description,
          image: data.image,
          priceNpr: data.priceNpr,
          costNpr: data.costNpr,
          supplier: data.supplier ?? null,
          qtyOnHand: data.qtyOnHand,
          minStock: data.minStock,
          compatibleWith: JSON.stringify(data.compatibleWith),
          featured: data.featured,
          barcode: data.barcode ?? null,
          ...(data.publishStatus ? { publishStatus: data.publishStatus } : {}),
        },
      });
      // Opening movement keeps the movement ledger complete from day one.
      if (data.qtyOnHand > 0) {
        await tx.stockMovement.create({
          data: {
            productId: created.id,
            type: 'RECEIVE',
            qtyDelta: data.qtyOnHand,
            refDoc: 'OPENING',
            staffName: staff.name,
          },
        });
      }
      return created;
    });

    await logAudit({
      staffName: staff.name,
      staffRole: staff.role,
      action: 'CREATE',
      entityType: 'Product',
      entityId: row.id,
      entityLabel: `${row.sku} — ${row.name}`,
      details: `slug: ${row.slug}`,
    });
    invalidatePublicCache();

    return json({ product: toAdminProduct(row, can(staff.role, 'cost.view')) }, 201);
  } catch (error) {
    console.error('POST /api/admin/products failed:', error);
    return jsonError('Internal server error', 500);
  }
}
