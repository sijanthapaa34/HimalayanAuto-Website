// Admin inquiry management: status changes, assignment and internal notes.
// Every change appends an immutable history entry. SALESPERSONS may only
// touch inquiries assigned to them. (No public-cache invalidation needed.)

import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { json, jsonError, readJson, requireStaff } from '@/lib/api-utils';
import { INQUIRY_STATUSES } from '@/lib/public-status';
import { parseHistory, toAdminInquiry } from '@/lib/serialize';
import { logAudit } from '@/lib/audit';
import type { InquiryHistoryEntry } from '@/lib/types';

export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  status: z.enum(INQUIRY_STATUSES).optional(),
  assignedTo: z.string().trim().max(100).nullable().optional(),
  appendNote: z.string().trim().max(2000).optional(),
});

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireStaff(req, 'inquiries.manage');
    if (!auth.ok) return auth.response;
    const { staff } = auth;

    const { id } = await params;
    const row = await db.inquiry.findUnique({ where: { id } });
    if (!row) return jsonError('Inquiry not found', 404);

    // Attribute rule: salespersons can only work their own assigned leads.
    if (staff.role === 'SALESPERSON' && row.assignedTo !== staff.name) {
      return jsonError('You can only manage inquiries assigned to you', 403);
    }

    const parsed = bodySchema.safeParse(await readJson(req));
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? 'Invalid request body', 400);
    }
    const { status, assignedTo, appendNote } = parsed.data;

    if (status === undefined && assignedTo === undefined && appendNote === undefined) {
      return jsonError('Nothing to update: provide status, assignedTo or appendNote', 400);
    }

    const now = new Date();
    const history: InquiryHistoryEntry[] = parseHistory(row.history);
    const data: { status?: string; assignedTo?: string | null; internalNotes?: string } = {};

    if (status !== undefined && status !== row.status) {
      data.status = status;
      history.push({ at: now.toISOString(), action: `Status changed to ${status}`, by: staff.name });
    }

    if (assignedTo !== undefined && assignedTo !== row.assignedTo) {
      data.assignedTo = assignedTo;
      history.push({
        at: now.toISOString(),
        action: assignedTo ? `Assigned to ${assignedTo}` : 'Unassigned',
        by: staff.name,
      });
    }

    if (appendNote) {
      const dateStr = now.toISOString().slice(0, 10);
      data.internalNotes = `${row.internalNotes}${row.internalNotes ? '\n' : ''}[${dateStr}] ${appendNote}`;
      history.push({ at: now.toISOString(), action: 'Note added', by: staff.name });
    }

    const updated = await db.inquiry.update({
      where: { id: row.id },
      data: { ...data, history: JSON.stringify(history) },
    });

    await logAudit({
      staffName: staff.name,
      staffRole: staff.role,
      action: 'INQUIRY_UPDATE',
      entityType: 'Inquiry',
      entityId: row.id,
      entityLabel: `${row.type} — ${row.name}`,
      details: Object.keys(data).join(', '),
    });

    return json({ inquiry: toAdminInquiry(updated) });
  } catch (error) {
    console.error('PUT /api/admin/inquiries/[id] failed:', error);
    return jsonError('Internal server error', 500);
  }
}
