// Append-only audit trail browsing for OWNER/MANAGER roles.

import type { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { json, jsonError, requireStaff } from '@/lib/api-utils';
import type { AuditEntry } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const auth = await requireStaff(req, 'audit.view');
    if (!auth.ok) return auth.response;

    const sp = req.nextUrl.searchParams;
    const entityType = sp.get('entityType') || undefined;
    const action = sp.get('action') || undefined;

    const rawLimit = Number(sp.get('limit'));
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 300) : 100;

    const rows = await db.auditLog.findMany({
      where: {
        ...(entityType ? { entityType } : {}),
        ...(action ? { action } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    const entries: AuditEntry[] = rows.map((row) => ({
      id: row.id,
      staffName: row.staffName,
      staffRole: row.staffRole,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      entityLabel: row.entityLabel,
      details: row.details,
      createdAt: row.createdAt.toISOString(),
    }));

    return json({ entries });
  } catch (error) {
    console.error('GET /api/admin/audit-logs failed:', error);
    return jsonError('Internal server error', 500);
  }
}
