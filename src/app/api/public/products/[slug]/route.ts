// Public product detail. Same preview rules as motorcycles: preview=1 with
// a valid staff session shows any publish state; everyone else sees PUBLISHED.

import type { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { getSessionStaff } from '@/lib/auth';
import { json, jsonError } from '@/lib/api-utils';
import { cacheGet, cacheSet } from '@/lib/cache';
import { toPublicProduct } from '@/lib/serialize';
import type { PublicProduct } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const wantsPreview = req.nextUrl.searchParams.get('preview') === '1';
    const isStaff = wantsPreview ? (await getSessionStaff(req)) !== null : false;

    if (!isStaff) {
      const cacheKey = `public:product:${slug}`;
      const cached = cacheGet<{ product: PublicProduct; related: PublicProduct[] }>(cacheKey);
      if (cached) return json(cached);

      const row = await db.product.findFirst({
        where: { slug, publishStatus: 'PUBLISHED' },
      });
      if (!row) return jsonError('Product not found', 404);

      const relatedRows = await db.product.findMany({
        where: { publishStatus: 'PUBLISHED', kind: row.kind, id: { not: row.id } },
        orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
        take: 4,
      });

      const payload = {
        product: toPublicProduct(row),
        related: relatedRows.map(toPublicProduct),
      };
      cacheSet(cacheKey, payload);
      return json(payload);
    }

    // Staff preview: any publish state, cache bypassed.
    const row = await db.product.findUnique({ where: { slug } });
    if (!row) return jsonError('Product not found', 404);

    const relatedRows = await db.product.findMany({
      where: { publishStatus: 'PUBLISHED', kind: row.kind, id: { not: row.id } },
      orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
      take: 4,
    });

    return json({
      product: toPublicProduct(row),
      related: relatedRows.map(toPublicProduct),
    });
  } catch (error) {
    console.error('GET /api/public/products/[slug] failed:', error);
    return jsonError('Internal server error', 500);
  }
}
