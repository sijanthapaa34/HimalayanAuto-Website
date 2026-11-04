// Public motorcycle catalog list. ONLY publishStatus='PUBLISHED' rows are
// ever returned, mapped through toPublicMotorcycle so availability is
// derived server-side and no internal field can leak.

import type { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { json, jsonError } from '@/lib/api-utils';
import { cacheGet, cacheSet } from '@/lib/cache';
import { toPublicMotorcycle } from '@/lib/serialize';
import type { PublicMotorcycle } from '@/lib/types';

export const dynamic = 'force-dynamic';

const SORTS = ['featured', 'price_asc', 'price_desc', 'newest'] as const;
type SortKey = (typeof SORTS)[number];

function sortPublicItems(
  items: PublicMotorcycle[],
  sort: SortKey,
): PublicMotorcycle[] {
  const byCreatedDesc = (a: PublicMotorcycle, b: PublicMotorcycle) =>
    b.createdAt.localeCompare(a.createdAt);
  switch (sort) {
    case 'price_asc':
      return [...items].sort((a, b) => a.priceNpr - b.priceNpr);
    case 'price_desc':
      return [...items].sort((a, b) => b.priceNpr - a.priceNpr);
    case 'newest':
      return [...items].sort(byCreatedDesc);
    case 'featured':
    default:
      // Featured bikes first, then newest within each group.
      return [...items].sort((a, b) => {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return byCreatedDesc(a, b);
      });
  }
}

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const rawSort = sp.get('sort');
    const qs = {
      category: sp.get('category')?.trim() || 'all',
      availability: sp.get('availability')?.trim() || '',
      q: sp.get('q')?.trim() || '',
      sort: SORTS.includes(rawSort as SortKey) ? (rawSort as SortKey) : 'featured',
    };

    const cacheKey = `public:motorcycles:${JSON.stringify(qs)}`;
    const cached = cacheGet<{ motorcycles: PublicMotorcycle[] }>(cacheKey);
    if (cached) return json(cached);

    const rows = await db.motorcycle.findMany({
      where: { publishStatus: 'PUBLISHED' },
      orderBy: { createdAt: 'desc' },
    });

    const needle = qs.q.toLowerCase();
    const items = sortPublicItems(
      rows
        .map(toPublicMotorcycle)
        .filter((m) => {
          if (qs.category !== 'all' && m.category !== qs.category) return false;
          if (qs.availability && m.availability !== qs.availability) return false;
          if (needle) {
            const haystack = `${m.name} ${m.category} ${m.brand}`.toLowerCase();
            if (!haystack.includes(needle)) return false;
          }
          return true;
        }),
      qs.sort,
    );

    const payload = { motorcycles: items };
    cacheSet(cacheKey, payload);
    return json(payload);
  } catch (error) {
    console.error('GET /api/public/motorcycles failed:', error);
    return jsonError('Internal server error', 500);
  }
}
