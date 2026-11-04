// Email outbox viewer (simulated sends): newest 100 notifications.

import type { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { json, jsonError, requireStaff } from '@/lib/api-utils';
import type { EmailEntry } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const auth = await requireStaff(req, 'emails.view');
    if (!auth.ok) return auth.response;

    const rows = await db.emailNotification.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    const emails: EmailEntry[] = rows.map((row) => ({
      id: row.id,
      toEmail: row.toEmail,
      subject: row.subject,
      body: row.body,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
    }));

    return json({ emails });
  } catch (error) {
    console.error('GET /api/admin/emails failed:', error);
    return jsonError('Internal server error', 500);
  }
}
