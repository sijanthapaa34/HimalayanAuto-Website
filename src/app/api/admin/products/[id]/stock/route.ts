// Stock adjustments — the ONLY way quantity changes happen. Every accepted
// adjustment writes an immutable StockMovement row and the new qtyOnHand in
// ONE transaction, and never lets qtyOnHand drop below zero.

import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { json, jsonError, readJson, requireStaff } from '@/lib/api-utils';
import { can } from '@/lib/rbac';
import { MOVEMENT_TYPES } from '@/lib/public-status';
import { toAdminProduct, toStockMovementView } from '@/lib/serialize';
import { invalidatePublicCache } from '@/lib/cache';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

/** Carry a 4xx out of the transaction so the tx rolls back cleanly. */
class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const bodySchema = z.object({
  type: z.enum(MOVEMENT_TYPES),
  quantity: z.number().int().positive('Quantity must be a positive whole number').optional(),
  newQty: z.number().int().min(0, 'New quantity cannot be negative').optional(),
  refDoc: z.string().trim().max(100).optional(),
  note: z.string().trim().max(500).optional(),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireStaff(req, 'stock.adjust');
    if (!auth.ok) return auth.response;
    const { staff } = auth;

    const { id } = await params;
    const parsed = bodySchema.safeParse(await readJson(req));
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? 'Invalid request body', 400);
    }
    const { type, quantity, newQty, refDoc, note } = parsed.data;

    // Validate inputs against the chosen movement type before touching stock.
    if ((type === 'RECEIVE' || type === 'ISSUE' || type === 'DAMAGE' || type === 'RETURN') && !quantity) {
      return jsonError(`quantity is required for ${type}`, 400);
    }
    if (type === 'ADJUST' && newQty === undefined) {
      return jsonError('newQty is required for ADJUST', 400);
    }

    const { product: updated, movement } = await db.$transaction(async (tx) => {
      const row = await tx.product.findUnique({ where: { id } });
      if (!row) throw new ApiError(404, 'Product not found');

      let delta: number;
      switch (type) {
        case 'RECEIVE':
        case 'RETURN':
          delta = quantity as number;
          break;
        case 'ISSUE':
        case 'DAMAGE':
          delta = -(quantity as number);
          break;
        case 'ADJUST':
          delta = (newQty as number) - row.qtyOnHand;
          break;
      }

      const next = row.qtyOnHand + delta;
      if (next < 0) {
        throw new ApiError(400, `Insufficient stock: only ${row.qtyOnHand} on hand`);
      }

      const saved = await tx.product.update({
        where: { id: row.id },
        data: { qtyOnHand: next },
      });
      const mov = await tx.stockMovement.create({
        data: {
          productId: row.id,
          type,
          qtyDelta: delta,
          refDoc: refDoc ?? null,
          note: note ?? null,
          staffName: staff.name,
        },
      });
      return { product: saved, movement: mov };
    });

    const sign = movement.qtyDelta >= 0 ? '+' : '';
    await logAudit({
      staffName: staff.name,
      staffRole: staff.role,
      action: 'STOCK_ADJUST',
      entityType: 'Product',
      entityId: updated.id,
      entityLabel: `${updated.sku} — ${updated.name}`,
      details: `${type} ${sign}${movement.qtyDelta}${refDoc ? ` (ref ${refDoc})` : ''}${
        type === 'ADJUST' ? ` [now ${updated.qtyOnHand}]` : ''
      }`,
    });
    invalidatePublicCache();

    return json({
      product: toAdminProduct(updated, can(staff.role, 'cost.view')),
      movement: toStockMovementView(movement),
    });
  } catch (error) {
    if (error instanceof ApiError) return jsonError(error.message, error.status);
    console.error('POST /api/admin/products/[id]/stock failed:', error);
    return jsonError('Internal server error', 500);
  }
}
