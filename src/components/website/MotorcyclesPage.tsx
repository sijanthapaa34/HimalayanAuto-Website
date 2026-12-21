'use client';

// Models listing page — the DISCOVER target from the Models selector panel.
// Fetches staff-PUBLISHED motorcycle listings from the website module
// (GET /api/public/website/motorcycles). Only units the staff published are
// shown — publication is controlled entirely from the staff management app.
// A pale-sky band carries the mono "THE LINEUP" header, live counts and a
// client-side search field.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bike, Search, SearchX, TriangleAlert } from 'lucide-react';
import { websiteService } from '@/lib/backend/services';
import type { PublicMotorcycleCard } from '@/lib/backend/types';
import { MotorcycleListingCard } from '@/components/website/MotorcycleCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export function MotorcyclesPage({
  initialCategory: _initialCategory,
  initialListings = null,
}: {
  initialCategory?: string;
  initialListings?: PublicMotorcycleCard[] | null;
}) {
  void _initialCategory; // kept for route-compatibility; listings carry no category filter

  const [listings, setListings] = useState<PublicMotorcycleCard[]>(initialListings ?? []);
  const [loading, setLoading] = useState(initialListings === null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await websiteService.motorcycles();
      setListings(Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load models.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialListings !== null) return;
    void load();
  }, [initialListings, load, retry]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return listings;
    return listings.filter((l) =>
      [l.brand, l.model, l.slug, l.year ? String(l.year) : null]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q) ||
      l.variants.some((v) =>
        [v.name, v.color].filter(Boolean).join(' ').toLowerCase().includes(q)
      ),
    );
  }, [listings, query]);

  const total = listings.length;

  return (
    <article>
      {/* ── Dark lineup band ───────────────────────────────────────────── */}
      <section className="border-b border-line bg-mist text-ink">
        <div className="mx-auto w-full max-w-7xl px-4 pb-12 pt-10 md:px-6 md:pb-14 md:pt-14">
          <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-accent-strong md:text-xs">
            Buddha Chowk · Pokhara · Nepal
          </p>
          <h1 className="mt-3 font-mono text-4xl font-bold uppercase leading-[0.95] tracking-tight break-words sm:text-5xl md:text-6xl">
            CFMOTO Motorcycles
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink/65">
            Every listed unit is physically at Buddha Chowk — priced, serviced and ready to ride from the Himalayan Auto Nexus showroom in Pokhara.
          </p>
          {!loading && !error && total > 0 ? (
            <p className="mt-2 max-w-xl text-sm text-ink/50">
              Browse CFMOTO street bikes Nepal, adventure bikes Nepal and sport bikes Nepal. All
              CFMOTO motorcycle prices in Nepal shown are on-road prices for Pokhara, Gandaki Province.
            </p>
          ) : null}
          <p className="mt-4 font-mono text-xs uppercase tracking-[0.25em] text-ink/65">
            {loading
              ? 'Loading the showroom…'
              : error
                ? 'Genuine CFMOTO motorcycles'
                : `${total} model${total === 1 ? '' : 's'} in the lineup`}
          </p>

          {!error ? (
            <div className="relative mt-8 max-w-md">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/50"
                aria-hidden
              />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search models…"
                aria-label="Search models"
                className="min-h-11 border-line bg-white pl-9 text-ink placeholder:text-ink/50 focus-visible:ring-accent-brand"
              />
            </div>
          ) : null}
        </div>
      </section>

      {/* ── Showcase grid ──────────────────────────────────────────────── */}
      <section className="bg-page py-12 md:py-16">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-80 rounded-lg" />
              ))}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center rounded-lg border border-line bg-mist px-6 py-14 text-center">
              <TriangleAlert className="h-8 w-8 text-warn" aria-hidden />
              <h2 className="mt-3 font-serif text-xl font-semibold text-ink">
                We couldn&apos;t load the models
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
            <div
              className={cn(
                'flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-accent-brand/60 bg-accent-wash/60 px-6 py-14 text-center',
              )}
            >
              {listings.length === 0 ? (
                <Bike className="h-8 w-8 text-accent-strong" aria-hidden />
              ) : (
                <SearchX className="h-8 w-8 text-accent-strong" aria-hidden />
              )}
              <p className="font-medium text-ink">
                {listings.length === 0 ? 'The lineup is being updated' : 'No models match your search'}
              </p>
              <p className="max-w-sm text-sm text-ink/60">
                {listings.length === 0
                  ? 'New stock arrives regularly — please check back soon or contact the showroom.'
                  : 'Try a different search term — every listed unit is physically at Buddha Chowk.'}
              </p>
              {listings.length > 0 ? (
                <Button
                  variant="outline"
                  onClick={() => setQuery('')}
                  className="mt-3 min-h-11 border-line bg-white text-ink hover:bg-white"
                >
                  Clear search
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((l) => (
                <MotorcycleListingCard key={l.id} listing={l} />
              ))}
            </div>
          )}
        </div>
      </section>
    </article>
  );
}
