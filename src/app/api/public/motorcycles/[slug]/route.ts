// Public motorcycle detail. Only PUBLISHED unless the caller is a logged-in
// staff member explicitly asking for preview=1 (dashboard preview mode).

import type { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { getSessionStaff } from '@/lib/auth';
import { json, jsonError } from '@/lib/api-utils';
import { cacheGet, cacheSet } from '@/lib/cache';
import { toPublicMotorcycle } from '@/lib/serialize';
import type { PublicMotorcycle } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const wantsPreview = req.nextUrl.searchParams.get('preview') === '1';
    const isStaff = wantsPreview ? (await getSessionStaff(req)) !== null : false;

    // Non-preview responses are identical for everyone → cacheable.
    if (!isStaff) {
      const cacheKey = `public:motorcycle:${slug}`;
      const cached = cacheGet<{
        motorcycle: PublicMotorcycle;
        related: PublicMotorcycle[];
        preview: boolean;
      }>(cacheKey);
      if (cached) return json(cached);

      const row = await db.motorcycle.findFirst({
        where: { slug, publishStatus: 'PUBLISHED' },
      });
      if (!row) return jsonError('Motorcycle not found', 404);

      const relatedRows = await db.motorcycle.findMany({
        where: { publishStatus: 'PUBLISHED', category: row.category, id: { not: row.id } },
        orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
        take: 3,
      });

      const payload = {
        motorcycle: toPublicMotorcycle(row),
        related: relatedRows.map(toPublicMotorcycle),
        preview: false,
      };
      cacheSet(cacheKey, payload);
      return json(payload);
    }

    // Staff preview: any publish state, bypasses the cache entirely.
    const row = await db.motorcycle.findUnique({ where: { slug } });
    if (!row) return jsonError('Motorcycle not found', 404);

    const relatedRows = await db.motorcycle.findMany({
      where: { publishStatus: 'PUBLISHED', category: row.category, id: { not: row.id } },
      orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
      take: 3,
    });

    return json({
      motorcycle: toPublicMotorcycle(row),
      related: relatedRows.map(toPublicMotorcycle),
      preview: true,
    });
  } catch (error) {
    console.error('GET /api/public/motorcycles/[slug] failed:', error);
    return jsonError('Internal server error', 500);
  }
}
