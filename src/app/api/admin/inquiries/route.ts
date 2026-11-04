// Admin inquiry list. SALESPERSONS only see inquiries assigned to them;
// every other role sees the full pipeline. Read-only — mutations live in
// [id]/route.ts (inquiry updates never invalidate the public cache).

import type { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { json, jsonError, requireStaff } from '@/lib/api-utils';
import { toAdminInquiry } from '@/lib/serialize';
import type { AdminInquiry } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const auth = await requireStaff(req, 'inquiries.view');
    if (!auth.ok) return auth.response;
    const { staff } = auth;

    const sp = req.nextUrl.searchParams;
    const type = sp.get('type') || undefined;
    const status = sp.get('status') || undefined;
    const q = sp.get('q')?.trim().toLowerCase() || '';

    const rows = await db.inquiry.findMany({
      where: {
        // Attribute rule: salespersons work their own book only.
        ...(staff.role === 'SALESPERSON' ? { assignedTo: staff.name } : {}),
        ...(type ? { type } : {}),
        ...(status ? { status } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });

    const inquiries: AdminInquiry[] = rows
      .filter((r) =>
        q ? `${r.name} ${r.phone} ${r.message} ${r.refLabel ?? ''}`.toLowerCase().includes(q) : true,
      )
      .map(toAdminInquiry);

    return json({ inquiries });
  } catch (error) {
    console.error('GET /api/admin/inquiries failed:', error);
    return jsonError('Internal server error', 500);
  }
}
