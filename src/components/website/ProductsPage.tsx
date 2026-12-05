'use client';

// Accessories / spare parts listing — the DISCOVER target of the dark
// selector panels. A dark band carries the mono uppercase title, the live
// count and category chips (derived from distinct categorySlug values on the
// backend items), plus a client-side search. There is NO public detail
// endpoint for products, so each card opens a QuickView dialog instead.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Phone, Search, SearchX, Send, TriangleAlert } from 'lucide-react';
import { publicService } from '@/lib/backend/services';
import type { PublicInventoryItem } from '@/lib/backend/types';
import { SHOWROOM } from '@/lib/site-identity';
import { formatNpr } from '@/lib/format';
import { assetUrl } from '@/lib/backend/client';
import { useApp } from '@/components/providers/AppProvider';
import { SafeImage } from '@/components/SafeImage';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { ProductCard } from '@/components/website/ProductCard';
import { cn } from '@/lib/utils';

/**
 * The backend `attributes` column is a raw JSON string. If it parses to an
 * object carrying `.product` or `.description`, surface that as the blurb —
 * otherwise omit the paragraph entirely.
 */
function describeAttributes(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      const candidate = obj.product ?? obj.description;
      if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
    }
  } catch {
    // Not valid JSON — omit per contract.
  }
  return null;
}

export function ProductsPage({
  kind,
  initialCategory,
}: {
  kind: 'ACCESSORY' | 'PART';
  initialCategory?: string;
}) {
  const { navigate } = useApp();
  const [items, setItems] = useState<PublicInventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  /** User-picked chip (null = follow the deep-link pre-filter). */
  const [picked, setPicked] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [quickView, setQuickView] = useState<PublicInventoryItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = kind === 'ACCESSORY' ? await publicService.accessories() : await publicService.spares();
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

  // Distinct categories (slug → display name) in encounter order.
  const categories = useMemo(() => {
    const seen = new Map<string, string>();
    for (const item of items) {
      if (!item.categorySlug) continue;
      if (!seen.has(item.categorySlug)) {
        seen.set(item.categorySlug, item.categoryName ?? item.categorySlug);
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
      if (category !== 'ALL' && p.categorySlug !== category) return false;
      if (q && !`${p.name} ${p.sku} ${p.brandName ?? ''} ${p.categoryName ?? ''}`.toLowerCase().includes(q)) {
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
      {/* ── Dark category band ─────────────────────────────────────────── */}
      <section className="bg-ink text-white">
        <div className="mx-auto w-full max-w-7xl px-4 pb-12 pt-10 md:px-6 md:pb-14 md:pt-14">
          <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-accent-brand md:text-xs">
            Buddha Chowk · Pokhara
          </p>
          <h1 className="mt-3 font-mono text-4xl font-bold uppercase leading-[0.95] tracking-tight break-words sm:text-5xl md:text-6xl">
            {kind === 'ACCESSORY' ? 'Accessories' : 'Spare parts'}
          </h1>
          <p className="mt-4 font-mono text-xs uppercase tracking-[0.25em] text-white/55">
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
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
                  aria-hidden
                />
                <Input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={kind === 'ACCESSORY' ? 'Search gear…' : 'Search parts or SKU…'}
                  aria-label="Search products"
                  className="min-h-11 border-white/25 bg-white/10 pl-9 text-white placeholder:text-white/40 focus-visible:ring-accent-brand"
                />
              </div>
            </>
          ) : null}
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
                We couldn&apos;t load the {nounPlural}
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
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-mist/60 px-6 py-14 text-center">
              <SearchX className="h-8 w-8 text-[#8a9095]" aria-hidden />
              <p className="font-medium text-ink">
                {items.length === 0 ? `No ${nounPlural} are listed right now` : 'No products match these filters'}
              </p>
              <p className="max-w-sm text-sm text-[#6f7578]">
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
                <ProductCard key={p.id} item={p} onOpen={setQuickView} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── QuickView dialog (no public detail endpoint exists) ────────── */}
      <Dialog open={quickView !== null} onOpenChange={(open) => !open && setQuickView(null)}>
        {quickView ? (
          <DialogContent className="max-w-3xl gap-0 overflow-hidden rounded-lg p-0">
            <DialogDescription className="sr-only">
              Quick view for {quickView.name} — reserve via inquiry or call the showroom.
            </DialogDescription>
            <div className="grid sm:grid-cols-2">
              <div className="bg-mist p-4 sm:p-6">
                <SafeImage
                  src={assetUrl(quickView.imageUrl)}
                  alt={quickView.name}
                  loading="eager"
                  className={cn(
                    'aspect-square w-full rounded-md border border-line object-cover',
                    !quickView.inStock && 'grayscale',
                  )}
                />
              </div>
              <div className="flex flex-col gap-3 p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <DialogTitle asChild>
                    <h2 className="font-serif text-xl font-semibold leading-snug text-ink">
                      {quickView.name}
                    </h2>
                  </DialogTitle>
                  <span
                    className={cn(
                      'mt-1 shrink-0 rounded-full px-2.5 py-1 text-xs font-medium',
                      quickView.inStock
                        ? 'bg-[#46875c]/10 text-[#38704c]'
                        : 'bg-black/5 text-[#6f7578]',
                    )}
                  >
                    {quickView.inStock ? `In stock — ${quickView.qtyOnHand} units` : 'Out of stock'}
                  </span>
                </div>

                <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#6f7578]">
                  {quickView.brandName ?? 'Generic'} · SKU {quickView.sku}
                </p>

                <p className="font-mono text-lg font-semibold text-ink">
                  {quickView.sellingPrice !== null ? formatNpr(quickView.sellingPrice) : 'Price on request'}
                </p>

                {quickView.categoryName || quickView.subcategoryName ? (
                  <p className="text-xs text-[#6f7578]">
                    {[quickView.categoryName, quickView.subcategoryName].filter(Boolean).join(' / ')}
                  </p>
                ) : null}

                {describeAttributes(quickView.attributes) ? (
                  <p className="text-sm leading-relaxed text-[#4b5257]">
                    {describeAttributes(quickView.attributes)}
                  </p>
                ) : null}

                <div className="mt-auto flex flex-wrap gap-3 pt-4">
                  <Button
                    onClick={() => {
                      setQuickView(null);
                      navigate({ page: 'contact' });
                    }}
                    className="min-h-11 bg-accent-brand px-5 text-white hover:bg-accent-deep"
                  >
                    <Send className="h-4 w-4" aria-hidden /> Reserve via inquiry
                  </Button>
                  <Button asChild variant="outline" className="min-h-11 border-line px-5">
                    <a href={SHOWROOM.phoneHref}>
                      <Phone className="h-4 w-4" aria-hidden /> Call the showroom
                    </a>
                  </Button>
                </div>
              </div>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>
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
