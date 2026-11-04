'use client';

// Accessories / spare parts listing — the DISCOVER target of the dark
// selector panels. A dark band carries the category chips + title (matching
// the Models listing), followed by the matching products as picture cards.
// Categories are derived live from published inventory, never hardcoded.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { SearchX, Star, TriangleAlert } from 'lucide-react';
import { apiGet } from '@/lib/client-api';
import type { PublicProduct } from '@/lib/types';
import { formatNpr } from '@/lib/format';
import { useApp } from '@/components/providers/AppProvider';
import { SafeImage } from '@/components/SafeImage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export function ProductsPage({
  kind,
  initialCategory,
}: {
  kind: 'ACCESSORY' | 'PART';
  initialCategory?: string;
}) {
  const { navigate } = useApp();
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [category, setCategory] = useState(initialCategory ?? 'ALL');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<{ products: PublicProduct[] }>(`/api/public/products?kind=${kind}`);
      setProducts(res.products ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load products.');
    } finally {
      setLoading(false);
    }
  }, [kind]);

  useEffect(() => {
    void load();
  }, [load, retry]);

  // Note: filters no longer need a reset effect — the page is remounted with
  // a fresh key whenever the route's kind/category changes (see WebsiteApp).

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category))),
    [products],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== 'ALL' && p.category !== category) return false;
      if (q && !`${p.name} ${p.category} ${p.sku}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, category, query]);

  const clearFilters = useCallback(() => {
    setCategory('ALL');
    setQuery('');
  }, []);

  const openProduct = useCallback(
    (slug: string) => navigate({ page: 'product-detail', slug }),
    [navigate],
  );

  const title = kind === 'ACCESSORY' ? 'Accessories' : 'Spare parts';
  const countText = loading
    ? 'Loading…'
    : kind === 'ACCESSORY'
      ? `${filtered.length} accessory${filtered.length === 1 ? '' : 'ries'} available at Buddha Chowk`
      : `${filtered.length} part${filtered.length === 1 ? '' : 's'} available at Buddha Chowk`;

  return (
    <article>
      {/* ── Dark category band ─────────────────────────────────────────── */}
      <section className="bg-ink text-white">
        <div className="mx-auto w-full max-w-7xl px-4 pb-12 pt-10 md:px-6 md:pb-14 md:pt-14">
          {!error ? (
            <div className="flex gap-2 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <Chip label="All" active={category === 'ALL'} onClick={() => setCategory('ALL')} />
              {categories.map((c) => (
                <Chip
                  key={c}
                  label={c}
                  active={category === c}
                  onClick={() => setCategory(c)}
                />
              ))}
            </div>
          ) : null}

          <h1 className="mt-10 font-mono text-4xl font-bold uppercase leading-[0.95] tracking-tight break-words sm:text-5xl md:text-6xl">
            {title}
          </h1>
          <p className="mt-4 font-mono text-xs uppercase tracking-[0.25em] text-white/55">
            {error ? 'Genuine parts & gear' : countText}
          </p>

          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={kind === 'ACCESSORY' ? 'Search gear…' : 'Search parts or SKU…'}
            aria-label="Search products"
            className="mt-8 min-h-11 w-full max-w-md border-white/25 bg-white/10 text-white placeholder:text-white/40 focus-visible:ring-accent-brand"
          />
        </div>
      </section>

      {/* ── Product grid ───────────────────────────────────────────────── */}
      <section className="bg-white py-12 md:py-16">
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
                We couldn&apos;t load the {kind === 'ACCESSORY' ? 'accessories' : 'spare parts'}
              </h2>
              <p className="mt-1 text-sm text-[#6f7578]">{error} — please try again.</p>
              <Button
                onClick={() => setRetry((r) => r + 1)}
                className="mt-5 min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep"
              >
                Try again
              </Button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center rounded-lg border border-line bg-mist px-6 py-14 text-center">
              <SearchX className="h-8 w-8 text-[#6f7578]" aria-hidden />
              <h2 className="mt-3 font-serif text-xl font-semibold text-ink">
                {products.length === 0
                  ? `No ${kind === 'ACCESSORY' ? 'accessories' : 'spare parts'} are listed right now`
                  : 'No products match these filters'}
              </h2>
              <p className="mt-1 text-sm text-[#6f7578]">
                {products.length === 0
                  ? 'Please check back soon — new stock arrives regularly.'
                  : 'Try a different category or search term.'}
              </p>
              {products.length > 0 ? (
                <Button variant="outline" onClick={clearFilters} className="mt-5 min-h-11">
                  Clear filters
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filtered.map((p) => (
                <ProductCard key={p.id} product={p} onOpen={openProduct} />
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
          ? 'border-accent-brand bg-accent-brand text-white'
          : 'border-white/20 text-white/65 hover:border-white/45 hover:text-white',
      )}
    >
      {label}
    </button>
  );
}

function ProductCard({ product, onOpen }: { product: PublicProduct; onOpen: (slug: string) => void }) {
  const stockTone = !product.inStock
    ? 'bg-black/5 text-[#6f7578]'
    : product.stockLabel === 'In stock'
      ? 'bg-[#46875c]/10 text-[#38704c]'
      : 'bg-[#a18347]/12 text-[#7c6434]';

  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`View details for ${product.name}`}
      onClick={() => onOpen(product.slug)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(product.slug);
        }
      }}
      className="group flex cursor-pointer flex-col overflow-hidden rounded-lg border border-line bg-white transition duration-200 hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2"
    >
      <div className="relative overflow-hidden">
        <SafeImage
          src={product.image}
          alt={product.name}
          className={cn(
            'aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]',
            !product.inStock && 'grayscale',
          )}
        />
        {!product.inStock ? (
          <span className="absolute left-3 top-3 rounded-full bg-ink/85 px-2.5 py-1 text-xs font-medium text-white">
            Out of stock
          </span>
        ) : null}
        {product.featured ? (
          <span className="absolute right-3 top-3 text-[#a18347]" title="Featured product">
            <Star className="h-4 w-4 fill-[#a18347]" aria-hidden />
            <span className="sr-only">Featured product</span>
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <span className="text-xs uppercase tracking-wide text-[#6f7578]">{product.category}</span>
        <h3 className="font-medium text-ink">{product.name}</h3>
        <p className="font-mono font-semibold text-ink">{formatNpr(product.priceNpr)}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <span className={cn('rounded-full px-2.5 py-1 text-xs font-medium', stockTone)}>
            {product.stockLabel}
          </span>
          <Button
            size="sm"
            variant="outline"
            className="min-h-9"
            onClick={(e) => {
              e.stopPropagation();
              onOpen(product.slug);
            }}
          >
            View details
          </Button>
        </div>
      </div>
    </article>
  );
}
