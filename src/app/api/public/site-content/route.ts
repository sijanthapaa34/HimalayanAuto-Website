// Public website content — key→value map consumed by every website page.
// Safe to cache aggressively; admin edits invalidate via invalidatePublicCache().

import { db } from '@/lib/db';
import { json, jsonError } from '@/lib/api-utils';
import { cacheGet, cacheSet } from '@/lib/cache';
import type { SiteContentMap } from '@/lib/types';

export const dynamic = 'force-dynamic';

const CACHE_KEY = 'public:site-content';

export async function GET() {
  try {
    const cached = cacheGet<SiteContentMap>(CACHE_KEY);
    if (cached) return json({ content: cached });

    const rows = await db.siteContent.findMany();
    const content: SiteContentMap = {};
    for (const row of rows) content[row.key] = row.value;

    cacheSet(CACHE_KEY, content);
    return json({ content });
  } catch (error) {
    console.error('GET /api/public/site-content failed:', error);
    return jsonError('Internal server error', 500);
  }
}
