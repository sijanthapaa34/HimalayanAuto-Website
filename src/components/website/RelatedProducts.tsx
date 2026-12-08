'use client';

// Related-products band on the accessory / spare-part DETAIL page — placed
// after the description and the Product Attributes table, before the
// "Keep exploring" cross-links, so customers naturally discover more of the
// catalogue without going back to the listing page.
//
// Data source: websiteService.relatedProducts(productId) →
// GET /api/public/website/products/{id}/related. The BACKEND owns the
// matching (same item type, fitment-model overlap, category / subcategory
// / brand affinity, no self-recommendation, no known-incompatible items) —
// this component only renders the result with the shared ProductCard
// design system. Nothing is hardcoded or mocked here.
//
// Graceful degradation: an empty result or a fetch error renders NOTHING —
// a secondary discovery section must never block the page or show an error
// box with unrelated products. Loading gets a quiet skeleton grid.

import { useEffect, useState } from 'react';
import { websiteService } from '@/lib/backend/services';
import type { PublicProductCard } from '@/lib/backend/types';
import { useApp } from '@/components/providers/AppProvider';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ProductCard } from '@/components/website/ProductCard';

/** Mirror of the per-request cap used in the fetch below. */
const RELATED_CAP = 8;

export function RelatedProducts({
  productId,
  itemType,
  categoryName,
}: {
  productId: string;
  itemType: 'SPARE_PART' | 'ACCESSORY';
  categoryName: string | null;
}) {
  const { navigate } = useApp();
  // items === null → still loading; [] → nothing relevant (hide);
  // failed → fetch error (hide). The component mounts fresh per product
  // (the detail page unmounts it while the next product loads), so the
  // initial state is always the correct starting point.
  const [items, setItems] = useState<PublicProductCard[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    websiteService
      .relatedProducts(productId, RELATED_CAP)
      .then((res) => {
        if (!alive) return;
        const list = Array.isArray(res) ? res : [];
        // Defensive: never show the current product, never show duplicates.
        const seen = new Set<string>();
        setItems(
          list.filter((p) => {
            if (p.id === productId || seen.has(p.id)) return false;
            seen.add(p.id);
            return true;
          }),
        );
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [productId]);

  // Empty result or failed fetch → hide the section entirely.
  if (failed) return null;
  if (items !== null && items.length === 0) return null;

  const isAccessory = itemType === 'ACCESSORY';
  const kicker = isAccessory ? 'Related accessories' : 'Compatible products';
  const title = isAccessory ? 'You may also like' : 'Related spare parts';
  const blurb = isAccessory
    ? 'Complementary gear from the same showroom stock at Buddha Chowk.'
    : 'Other parts for your machine, stocked and fitted at Buddha Chowk.';
  const listingPage = isAccessory ? 'accessories' : 'parts';

  const viewAll = () =>
    navigate({ page: listingPage, ...(categoryName ? { category: categoryName } : {}) });

  return (
    <section className="bg-page py-10 text-ink md:py-14" aria-labelledby="related-products-title">
      <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-accent-strong md:text-xs">
              {kicker}
            </p>
            <h2
              id="related-products-title"
              className="mt-2 font-serif text-2xl font-bold leading-tight sm:text-3xl"
            >
              {title}
            </h2>
            <p className="mt-2 max-w-xl text-sm text-[#687780]">{blurb}</p>
          </div>
          {/* The backend returns at most RELATED_CAP items — reaching the cap
              means the shelf has more to show, so hand customers the full
              listing (pre-filtered to this product's category when known). */}
          {items !== null && items.length >= RELATED_CAP ? (
            <Button
              variant="outline"
              onClick={viewAll}
              className="min-h-11 border-line bg-transparent px-5 text-ink hover:bg-accent-wash hover:text-ink"
            >
              View all {categoryName ? categoryName.toLowerCase() : isAccessory ? 'accessories' : 'spare parts'}
            </Button>
          ) : null}
        </div>

        {/* Mobile 2 cards per row · tablet 3 · desktop 4 — consistent square
            imagery and equal card heights come from the shared ProductCard. */}
        {items === null ? (
          <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="overflow-hidden rounded-xl border border-line bg-white">
                <Skeleton className="aspect-square w-full rounded-none" />
                <div className="space-y-2 p-4">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
            {items.map((p) => (
              <ProductCard
                key={p.id}
                item={p}
                onOpen={(item) => navigate({ page: 'product-detail', slug: item.id })}
                onEnquire={(item) => navigate({ page: 'contact', productId: item.id })}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
