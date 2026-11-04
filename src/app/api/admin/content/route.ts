// Website content management: read the full key→value map, or apply a
// batch of upserts. Only known SITE_CONTENT_KEYS are accepted.

import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { json, jsonError, readJson, requireStaff } from '@/lib/api-utils';
import { invalidatePublicCache } from '@/lib/cache';
import { logAudit } from '@/lib/audit';
import { SITE_CONTENT_KEYS, type SiteContentMap } from '@/lib/types';

export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  updates: z.record(z.string(), z.string()),
});

async function loadContentMap(): Promise<SiteContentMap> {
  const rows = await db.siteContent.findMany();
  const content: SiteContentMap = {};
  for (const row of rows) content[row.key] = row.value;
  return content;
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireStaff(req, 'content.view');
    if (!auth.ok) return auth.response;

    return json({ content: await loadContentMap() });
  } catch (error) {
    console.error('GET /api/admin/content failed:', error);
    return jsonError('Internal server error', 500);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await requireStaff(req, 'content.edit');
    if (!auth.ok) return auth.response;
    const { staff } = auth;

    const parsed = bodySchema.safeParse(await readJson(req));
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? 'Invalid request body', 400);
    }
    const updates = parsed.data.updates;
    const keys = Object.keys(updates);
    if (keys.length === 0) {
      return jsonError('No updates provided', 400);
    }

    const known = SITE_CONTENT_KEYS as readonly string[];
    const invalid = keys.filter((key) => !known.includes(key));
    if (invalid.length > 0) {
      return jsonError(`Invalid content key: ${invalid[0]}`, 400);
    }

    await db.$transaction(
      keys.map((key) =>
        db.siteContent.upsert({
          where: { key },
          update: { value: updates[key] },
          create: { key, value: updates[key] },
        }),
      ),
    );

    await logAudit({
      staffName: staff.name,
      staffRole: staff.role,
      action: 'CONTENT_UPDATE',
      entityType: 'SiteContent',
      entityId: 'site',
      entityLabel: 'Website content',
      details: keys.join(', '),
    });
    invalidatePublicCache();

    return json({ content: await loadContentMap() });
  } catch (error) {
    console.error('PUT /api/admin/content failed:', error);
    return jsonError('Internal server error', 500);
  }
}
