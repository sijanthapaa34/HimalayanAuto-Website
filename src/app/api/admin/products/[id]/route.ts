// Admin product detail: read (with recent stock movements), partial update,
// delete. Note: direct qtyOnHand edits are intentionally NOT accepted here —
// all quantity changes must flow through /stock so every unit change has a
// matching movement row. Cost/supplier returned only with 'cost.view'.

import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { json, jsonError, readJson, requireStaff } from '@/lib/api-utils';
import { can } from '@/lib/rbac';
import { PUBLISH_STATUSES } from '@/lib/public-status';
import { slugify, toAdminProduct, toStockMovementView } from '@/lib/serialize';
import { invalidatePublicCache } from '@/lib/cache';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

// Same fields as create, all optional — minus qtyOnHand (see file header).
const productUpdateSchema = z
  .object({
    kind: z.enum(['ACCESSORY', 'PART']),
    sku: z.string().trim().min(3, 'SKU must be at least 3 characters'),
    name: z.string().trim().min(2, 'Name must be at least 2 characters'),
    slug: z.string().max(100),
    category: z.string().trim().min(1, 'Category is required'),
    description: z.string(),
    image: z.string(),
    priceNpr: z.number().positive('Price must be greater than 0'),
    costNpr: z.number().min(0),
    supplier: z.string().trim().max(200).nullish(),
    minStock: z.number().int().min(0),
    compatibleWith: z.array(z.string()),
    featured: z.boolean(),
    barcode: z.string().trim().max(100).nullish(),
    publishStatus: z.enum(PUBLISH_STATUSES),
  })
  .partial();

interface ProductUpdates {
  kind?: string;
  sku?: string;
  name?: string;
  slug?: string;
  category?: string;
  description?: string;
  image?: string;
  priceNpr?: number;
  costNpr?: number;
  supplier?: string | null;
  minStock?: number;
  compatibleWith?: string;
  featured?: boolean;
  barcode?: string | null;
  publishStatus?: string;
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireStaff(req, 'products.view');
    if (!auth.ok) return auth.response;
    const { staff } = auth;

    const { id } = await params;
    const row = await db.product.findUnique({ where: { id } });
    if (!row) return jsonError('Product not found', 404);

    const movements = await db.stockMovement.findMany({
      where: { productId: row.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return json({
      product: toAdminProduct(row, can(staff.role, 'cost.view')),
      movements: movements.map(toStockMovementView),
    });
  } catch (error) {
    console.error('GET /api/admin/products/[id] failed:', error);
    return jsonError('Internal server error', 500);
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireStaff(req, 'products.edit');
    if (!auth.ok) return auth.response;
    const { staff } = auth;

    const { id } = await params;
    const row = await db.product.findUnique({ where: { id } });
    if (!row) return jsonError('Product not found', 404);

    const parsed = productUpdateSchema.safeParse(await readJson(req));
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? 'Invalid request body', 400);
    }
    const d = parsed.data;

    if (
      d.publishStatus !== undefined &&
      d.publishStatus !== row.publishStatus &&
      !can(staff.role, 'products.publish')
    ) {
      return jsonError('You do not have permission to change publish status', 403);
    }

    if (d.sku !== undefined && d.sku !== row.sku) {
      const skuOwner = await db.product.findUnique({ where: { sku: d.sku } });
      if (skuOwner) return jsonError('SKU already exists', 409);
    }

    const updates: ProductUpdates = {};
    const changed: string[] = [];
    const track = <K extends keyof ProductUpdates>(
      key: K,
      next: ProductUpdates[K] | undefined,
      current: ProductUpdates[K],
    ) => {
      if (next === undefined) return;
      if (next !== current) {
        updates[key] = next;
        changed.push(key);
      }
    };

    track('kind', d.kind, row.kind);
    track('sku', d.sku, row.sku);
    track('name', d.name, row.name);
    track('category', d.category, row.category);
    track('description', d.description, row.description);
    track('image', d.image, row.image);
    track('priceNpr', d.priceNpr, row.priceNpr);
    track('costNpr', d.costNpr, row.costNpr);
    // Note: explicit null clears the field (absent = no change).
    track('supplier', d.supplier, row.supplier);
    track('minStock', d.minStock, row.minStock);
    track('featured', d.featured, row.featured);
    track('barcode', d.barcode, row.barcode);
    track('publishStatus', d.publishStatus, row.publishStatus);

    if (d.compatibleWith !== undefined && JSON.stringify(d.compatibleWith) !== row.compatibleWith) {
      updates.compatibleWith = JSON.stringify(d.compatibleWith);
      changed.push('compatibleWith');
    }
    if (d.slug !== undefined && slugify(d.slug) !== row.slug) {
      let candidate = slugify(d.slug);
      let n = 1;
      for (;;) {
        const existing = await db.product.findUnique({ where: { slug: candidate } });
        if (!existing || existing.id === row.id) break;
        n += 1;
        candidate = `${slugify(d.slug)}-${n}`;
      }
      updates.slug = candidate;
      changed.push('slug');
    }

    if (changed.length === 0) {
      return json({ product: toAdminProduct(row, can(staff.role, 'cost.view')) });
    }

    const updated = await db.product.update({ where: { id: row.id }, data: updates });

    await logAudit({
      staffName: staff.name,
      staffRole: staff.role,
      action: 'UPDATE',
      entityType: 'Product',
      entityId: row.id,
      entityLabel: `${updated.sku} — ${updated.name}`,
      details: changed.join(', '),
    });
    invalidatePublicCache();

    return json({ product: toAdminProduct(updated, can(staff.role, 'cost.view')) });
  } catch (error) {
    console.error('PUT /api/admin/products/[id] failed:', error);
    return jsonError('Internal server error', 500);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireStaff(req, 'products.delete');
    if (!auth.ok) return auth.response;
    const { staff } = auth;

    const { id } = await params;
    const row = await db.product.findUnique({ where: { id } });
    if (!row) return jsonError('Product not found', 404);

    await db.product.delete({ where: { id: row.id } });

    await logAudit({
      staffName: staff.name,
      staffRole: staff.role,
      action: 'DELETE',
      entityType: 'Product',
      entityId: row.id,
      entityLabel: `${row.sku} — ${row.name}`,
    });
    invalidatePublicCache();

    return json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/admin/products/[id] failed:', error);
    return jsonError('Internal server error', 500);
  }
}
