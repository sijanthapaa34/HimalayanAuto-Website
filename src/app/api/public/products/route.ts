// Public accessories & spare parts list. ONLY PUBLISHED rows, stock shown
// as a derived label — raw quantities and cost/supplier never leave here.

import type { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { json, jsonError } from '@/lib/api-utils';
import { cacheGet, cacheSet } from '@/lib/cache';
import { toPublicProduct } from '@/lib/serialize';
import type { PublicProduct } from '@/lib/types';

export const dynamic = 'force-dynamic';

const SORTS = ['featured', 'price_asc', 'price_desc', 'newest'] as const;
type SortKey = (typeof SORTS)[number];
const KINDS = ['ACCESSORY', 'PART'] as const;

function sortPublicItems(items: PublicProduct[], sort: SortKey): PublicProduct[] {
  const byCreatedDesc = (a: PublicProduct, b: PublicProduct) =>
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
    const rawKind = sp.get('kind');
    const qs = {
      kind: KINDS.includes(rawKind as (typeof KINDS)[number]) ? rawKind : '',
      category: sp.get('category')?.trim() || 'all',
      q: sp.get('q')?.trim() || '',
      sort: SORTS.includes(rawSort as SortKey) ? (rawSort as SortKey) : 'featured',
    };

    const cacheKey = `public:products:${JSON.stringify(qs)}`;
    const cached = cacheGet<{ products: PublicProduct[] }>(cacheKey);
    if (cached) return json(cached);

    const rows = await db.product.findMany({
      where: {
        publishStatus: 'PUBLISHED',
        ...(qs.kind ? { kind: qs.kind } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });

    const needle = qs.q.toLowerCase();
    const items = sortPublicItems(
      rows
        .map(toPublicProduct)
        .filter((p) => {
          if (qs.category !== 'all' && p.category !== qs.category) return false;
          if (needle) {
            const haystack = `${p.name} ${p.category} ${p.sku}`.toLowerCase();
            if (!haystack.includes(needle)) return false;
          }
          return true;
        }),
      qs.sort,
    );

    const payload = { products: items };
    cacheSet(cacheKey, payload);
    return json(payload);
  } catch (error) {
    console.error('GET /api/public/products failed:', error);
    return jsonError('Internal server error', 500);
  }
}
