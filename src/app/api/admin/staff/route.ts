// Staff administration: directory listing (with a lightweight names-only
// mode for any staff member) and creation (OWNER-only via 'staff.manage').

import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { json, jsonError, readJson, requireStaff } from '@/lib/api-utils';
import { hashPassword } from '@/lib/auth';
import { can, ROLE_PERMISSIONS } from '@/lib/rbac';
import { toAdminStaff } from '@/lib/serialize';
import { logAudit } from '@/lib/audit';
import type { AdminStaffInfo } from '@/lib/types';

export const dynamic = 'force-dynamic';

const STAFF_ROLES = ['OWNER', 'MANAGER', 'SALESPERSON', 'INVENTORY_MGR', 'PARTS_MGR'] as const;

const bodySchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.email('Please enter a valid email address'),
  role: z.enum(STAFF_ROLES),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export async function GET(req: NextRequest) {
  try {
    const auth = await requireStaff(req);
    if (!auth.ok) return auth.response;
    const { staff } = auth;

    // Names-only mode: any staff may list colleague names (e.g. assignee pickers).
    if (req.nextUrl.searchParams.get('names') === '1') {
      const rows = await db.staff.findMany({
        where: { active: true },
        orderBy: { name: 'asc' },
        select: { name: true },
      });
      return json({ staff: rows });
    }

    if (!can(staff.role, 'staff.view')) {
      return jsonError('You do not have permission to perform this action', 403);
    }

    const rows = await db.staff.findMany({ orderBy: { createdAt: 'desc' } });
    const list: AdminStaffInfo[] = rows.map(toAdminStaff); // passwordHash never serialized
    return json({ staff: list });
  } catch (error) {
    console.error('GET /api/admin/staff failed:', error);
    return jsonError('Internal server error', 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireStaff(req, 'staff.manage');
    if (!auth.ok) return auth.response;
    const { staff: actor } = auth;

    const parsed = bodySchema.safeParse(await readJson(req));
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? 'Invalid request body', 400);
    }
    const data = parsed.data;

    if (!(data.role in ROLE_PERMISSIONS)) {
      return jsonError('Invalid role', 400);
    }

    const email = data.email.trim().toLowerCase();
    const existing = await db.staff.findUnique({ where: { email } });
    if (existing) return jsonError('A staff member with this email already exists', 409);

    const row = await db.staff.create({
      data: {
        name: data.name,
        email,
        role: data.role,
        passwordHash: hashPassword(data.password),
      },
    });

    await logAudit({
      staffName: actor.name,
      staffRole: actor.role,
      action: 'STAFF_CREATE',
      entityType: 'Staff',
      entityId: row.id,
      entityLabel: row.name,
      details: `role: ${row.role}`,
    });

    return json({ staff: toAdminStaff(row) }, 201);
  } catch (error) {
    console.error('POST /api/admin/staff failed:', error);
    return jsonError('Internal server error', 500);
  }
}
