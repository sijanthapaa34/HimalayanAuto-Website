// Staff dashboard aggregate: counts, queues and recent activity.
// Any authenticated staff role may read it; serialization strips cost
// fields from product payloads unless the role has 'cost.view'.

import type { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { json, jsonError, requireStaff } from '@/lib/api-utils';
import { can } from '@/lib/rbac';
import { isLowStock } from '@/lib/public-status';
import { toAdminInquiry, toAdminMotorcycle, toAdminProduct } from '@/lib/serialize';
import { todayIso } from '@/lib/format';
import type { DashboardStats } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const auth = await requireStaff(req);
    if (!auth.ok) return auth.response;
    const { staff } = auth;

    // Start of the current day in Asia/Kathmandu (UTC+5:45).
    const OFF = 5.75 * 3600 * 1000;
    const k = new Date(Date.now() + OFF);
    const todayStart = new Date(
      Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate()) - OFF,
    );
    const today = todayIso();

    const [
      motoTotal,
      motoPublished,
      motoDraft,
      motoAvailable,
      motoReserved,
      motoSold,
      motoInTransit,
      prodAccessories,
      prodParts,
      prodPublished,
      inqTotal,
      inqNew,
      inqToday,
      inqConverted,
      upcomingTestRides,
      unscheduledNewTestRides,
      recentInquiryRows,
      pendingPublishRows,
      productRows,
      recentAuditRows,
    ] = await Promise.all([
      db.motorcycle.count(),
      db.motorcycle.count({ where: { publishStatus: 'PUBLISHED' } }),
      db.motorcycle.count({ where: { publishStatus: 'DRAFT' } }),
      db.motorcycle.count({ where: { stockStatus: 'AVAILABLE' } }),
      db.motorcycle.count({ where: { stockStatus: 'RESERVED' } }),
      db.motorcycle.count({ where: { stockStatus: 'SOLD' } }),
      db.motorcycle.count({ where: { stockStatus: 'IN_TRANSIT' } }),
      db.product.count({ where: { kind: 'ACCESSORY' } }),
      db.product.count({ where: { kind: 'PART' } }),
      db.product.count({ where: { publishStatus: 'PUBLISHED' } }),
      db.inquiry.count(),
      db.inquiry.count({ where: { status: 'NEW' } }),
      db.inquiry.count({ where: { createdAt: { gte: todayStart } } }),
      db.inquiry.count({ where: { status: 'CONVERTED' } }),
      db.inquiry.count({
        where: {
          type: 'TEST_RIDE',
          preferredDate: { gte: today },
          status: { notIn: ['CLOSED', 'CONVERTED'] },
        },
      }),
      db.inquiry.count({
        where: {
          type: 'TEST_RIDE',
          status: 'NEW',
          OR: [{ preferredDate: null }, { preferredDate: { lt: today } }],
        },
      }),
      db.inquiry.findMany({ orderBy: { createdAt: 'desc' }, take: 5 }),
      db.motorcycle.findMany({
        where: { publishStatus: { in: ['DRAFT', 'UNPUBLISHED'] } },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
      db.product.findMany({ orderBy: { createdAt: 'desc' } }),
      db.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 8 }),
    ]);

    const includeCost = can(staff.role, 'cost.view');

    // Single pass: counts low-stock (qty > 0, at/below min) and out-of-stock
    // (qty <= 0) products, keeping the 6 lowest-qty low-stock rows for the list.
    let lowStock = 0;
    let outOfStock = 0;
    const lowStockRows = productRows
      .filter((p) => {
        if (p.qtyOnHand <= 0) {
          outOfStock += 1;
          return false;
        }
        if (isLowStock(p.qtyOnHand, p.minStock)) {
          lowStock += 1;
          return true;
        }
        return false;
      })
      .sort((a, b) => a.qtyOnHand - b.qtyOnHand)
      .slice(0, 6);

    const stats: DashboardStats = {
      motorcycles: {
        total: motoTotal,
        published: motoPublished,
        draft: motoDraft,
        available: motoAvailable,
        reserved: motoReserved,
        sold: motoSold,
        inTransit: motoInTransit,
      },
      products: {
        accessories: prodAccessories,
        parts: prodParts,
        published: prodPublished,
        lowStock,
        outOfStock,
      },
      inquiries: {
        total: inqTotal,
        new: inqNew,
        today: inqToday,
        converted: inqConverted,
      },
      testRides: {
        upcoming: upcomingTestRides,
        unscheduledNew: unscheduledNewTestRides,
      },
      recentInquiries: recentInquiryRows.map(toAdminInquiry),
      pendingPublish: pendingPublishRows.map(toAdminMotorcycle),
      lowStockProducts: lowStockRows.map((p) => toAdminProduct(p, includeCost)),
      recentAudit: recentAuditRows.map((row) => ({
        id: row.id,
        staffName: row.staffName,
        staffRole: row.staffRole,
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        entityLabel: row.entityLabel,
        details: row.details,
        createdAt: row.createdAt.toISOString(),
      })),
    };

    return json(stats);
  } catch (error) {
    console.error('GET /api/admin/dashboard failed:', error);
    return jsonError('Internal server error', 500);
  }
}
