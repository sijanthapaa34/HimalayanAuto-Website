'use client';

// Accessories / spare parts listing — the DISCOVER target of the dark
// selector panels. A dark band carries the mono uppercase title, the live
// count and category chips (derived from distinct categoryName values on the
// backend items), plus a client-side search. Selecting a card opens the
// product DETAIL page (photos, description, price, Product Attributes).

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, SearchX, TriangleAlert } from 'lucide-react';
import { websiteService } from '@/lib/backend/services';
import type { PublicProductCard } from '@/lib/backend/types';
import { useApp } from '@/components/providers/AppProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { ProductCard } from '@/components/website/ProductCard';
import { cn } from '@/lib/utils';

export function ProductsPage({
  kind,
  initialCategory,
}: {
  kind: 'ACCESSORY' | 'PART';
  initialCategory?: string;
}) {
  const { navigate } = useApp();
  const [items, setItems] = useState<PublicProductCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  /** User-picked chip (null = follow the deep-link pre-filter). */
  const [picked, setPicked] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await websiteService.products(kind === 'ACCESSORY' ? 'ACCESSORY' : 'SPARE_PART');
      setItems(Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load products.');
    } finally {
      setLoading(false);
    }
  }, [kind]);

  useEffect(() => {
    void load();
  }, [load, retry]);

  // Distinct categories (name → name) in encounter order.
  const categories = useMemo(() => {
    const seen = new Map<string, string>();
    for (const item of items) {
      if (!item.categoryName) continue;
      if (!seen.has(item.categoryName)) {
        seen.set(item.categoryName, item.categoryName);
      }
    }
    return Array.from(seen.entries()).map(([slug, name]) => ({ slug, name }));
  }, [items]);

  // Active chip: the user's pick wins; otherwise the deep-link category
  // pre-filter (a categorySlug) applies once the items are known.
  const category =
    picked ??
    (initialCategory && categories.some((c) => c.slug === initialCategory) ? initialCategory : 'ALL');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((p) => {
      if (category !== 'ALL' && p.categoryName !== category) return false;
      if (q && !`${p.name} ${p.sku} ${p.brand ?? ''} ${p.categoryName ?? ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [items, category, query]);

  const clearFilters = useCallback(() => {
    setPicked('ALL');
    setQuery('');
  }, []);

  const noun = kind === 'ACCESSORY' ? 'accessory' : 'part';
  const nounPlural = kind === 'ACCESSORY' ? 'accessories' : 'parts';

  return (
    <article>
      {/* ── Pale-sky category band ─────────────────────────────────── */}
      <section className="border-b border-line bg-mist text-ink">
        <div className="mx-auto w-full max-w-7xl px-4 pb-12 pt-10 md:px-6 md:pb-14 md:pt-14">
          <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-accent-strong md:text-xs">
            Buddha Chowk · Pokhara
          </p>
          <h1 className="mt-3 font-mono text-4xl font-bold uppercase leading-[0.95] tracking-tight break-words sm:text-5xl md:text-6xl">
            {kind === 'ACCESSORY' ? 'Accessories' : 'Spare parts'}
          </h1>
          <p className="mt-4 font-mono text-xs uppercase tracking-[0.25em] text-ink/55">
            {loading
              ? 'Loading the showroom…'
              : error
                ? 'Genuine CFMoto gear & parts'
                : `${filtered.length} ${filtered.length === 1 ? noun : nounPlural} available at Buddha Chowk`}
          </p>

          {!error ? (
            <>
              <div className="mt-8 flex gap-2 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <Chip label="All" active={category === 'ALL'} onClick={() => setPicked('ALL')} />
                {categories.map((c) => (
                  <Chip
                    key={c.slug}
                    label={c.name}
                    active={category === c.slug}
                    onClick={() => setPicked(c.slug)}
                  />
                ))}
              </div>

              <div className="relative mt-6 max-w-md">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40"
                  aria-hidden
                />
                <Input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={kind === 'ACCESSORY' ? 'Search gear…' : 'Search parts or SKU…'}
                  aria-label="Search products"
                  className="min-h-11 border-line bg-white pl-9 text-ink placeholder:text-ink/40 focus-visible:ring-accent-brand"
                />
              </div>
            </>
          ) : null}
        </div>
      </section>

      {/* ── Product grid ───────────────────────────────────────────────── */}
      <section className="bg-page py-12 md:py-16">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-hidden>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <Skeleton key={i} className="h-72 rounded-lg" />
              ))}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center rounded-lg border border-line bg-mist px-6 py-14 text-center">
              <TriangleAlert className="h-8 w-8 text-warn" aria-hidden />
              <h2 className="mt-3 font-serif text-xl font-semibold text-ink">
                We couldn&apos;t load the {nounPlural}
              </h2>
              <p className="mt-1 text-sm text-[#687780]">{error} — please try again.</p>
              <Button
                onClick={() => setRetry((r) => r + 1)}
                className="mt-5 min-h-11 bg-accent-brand px-6 text-ink hover:bg-accent-deep"
              >
                Try again
              </Button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-mist/60 px-6 py-14 text-center">
              <SearchX className="h-8 w-8 text-ink/35" aria-hidden />
              <p className="font-medium text-ink">
                {items.length === 0 ? `No ${nounPlural} are listed right now` : 'No products match these filters'}
              </p>
              <p className="max-w-sm text-sm text-[#687780]">
                {items.length === 0
                  ? 'Please check back soon — new stock arrives regularly.'
                  : 'Try a different category or search term.'}
              </p>
              {items.length > 0 ? (
                <Button variant="outline" onClick={clearFilters} className="mt-3 min-h-11">
                  Clear filters
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filtered.map((p) => (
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
    </article>
  );
}

function Chip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'min-h-11 shrink-0 whitespace-nowrap rounded-full border px-4 font-mono text-xs uppercase tracking-[0.18em] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent-brand',
        active
          ? 'border-accent-brand bg-accent-soft font-semibold text-ink'
          : 'border-line text-ink/60 hover:border-accent-brand hover:text-ink',
      )}
    >
      {label}
    </button>
  );
}
