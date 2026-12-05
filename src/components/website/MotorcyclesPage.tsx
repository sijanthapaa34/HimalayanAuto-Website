'use client';

// Models listing page — the DISCOVER target from the Models selector panel.
// Fetches AVAILABLE motorcycle UNITS from the Spring backend and groups them
// by model into picture cards. A dark band carries the mono "THE LINEUP"
// header, the live unit/model count and a client-side search field.
//
// Note: `initialCategory` is kept for route-compatibility only — the public
// backend does not expose model categories on units, so it is treated as a
// no-op (the page always renders the full lineup).

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bike, Search, SearchX, TriangleAlert } from 'lucide-react';
import { publicService } from '@/lib/backend/services';
import type { PublicMotorcycle } from '@/lib/backend/types';
import { groupUnitsByModel } from '@/components/website/MotorcycleCard';
import { MotorcycleCard } from '@/components/website/MotorcycleCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export function MotorcyclesPage({ initialCategory: _initialCategory }: { initialCategory?: string }) {
  void _initialCategory; // no-op — categories are not exposed on public units

  const [units, setUnits] = useState<PublicMotorcycle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await publicService.motorcycles();
      setUnits(Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load models.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, retry]);

  const models = useMemo(() => groupUnitsByModel(units), [units]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return models;
    return models.filter((m) => `${m.brand} ${m.name} ${m.year}`.toLowerCase().includes(q));
  }, [models, query]);

  const modelCount = models.length;
  const unitCount = units.length;

  return (
    <article>
      {/* ── Dark lineup band ───────────────────────────────────────────── */}
      <section className="bg-ink text-white">
        <div className="mx-auto w-full max-w-7xl px-4 pb-12 pt-10 md:px-6 md:pb-14 md:pt-14">
          <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-accent-brand md:text-xs">
            Buddha Chowk · Pokhara
          </p>
          <h1 className="mt-3 font-mono text-4xl font-bold uppercase leading-[0.95] tracking-tight break-words sm:text-5xl md:text-6xl">
            The lineup
          </h1>
          <p className="mt-4 font-mono text-xs uppercase tracking-[0.25em] text-white/55">
            {loading
              ? 'Loading the showroom…'
              : error
                ? 'Genuine CFMoto motorcycles'
                : `${modelCount} model${modelCount === 1 ? '' : 's'} · ${unitCount} unit${unitCount === 1 ? '' : 's'} at Buddha Chowk`}
          </p>

          {!error ? (
            <div className="relative mt-8 max-w-md">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
                aria-hidden
              />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search models…"
                aria-label="Search models"
                className="min-h-11 border-white/25 bg-white/10 pl-9 text-white placeholder:text-white/40 focus-visible:ring-accent-brand"
              />
            </div>
          ) : null}
        </div>
      </section>

      {/* ── Showcase grid ──────────────────────────────────────────────── */}
      <section className="bg-white py-12 md:py-16">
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
              <p className="mt-1 text-sm text-[#6f7578]">{error} — please try again.</p>
              <Button
                onClick={() => setRetry((r) => r + 1)}
                className="mt-5 min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep"
              >
                Try again
              </Button>
            </div>
          ) : filtered.length === 0 ? (
            /* AdminEmpty-style empty state (dark) */
            <div
              className={cn(
                'flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-white/20 bg-ink px-6 py-14 text-center',
              )}
            >
              {models.length === 0 ? <Bike className="h-8 w-8 text-white/35" aria-hidden /> : <SearchX className="h-8 w-8 text-white/35" aria-hidden />}
              <p className="font-medium text-white">
                {models.length === 0 ? 'The lineup is being updated' : 'No models match your search'}
              </p>
              <p className="max-w-sm text-sm text-white/55">
                {models.length === 0
                  ? 'New stock arrives regularly — please check back soon or contact the showroom.'
                  : 'Try a different search term — every listed unit is physically at Buddha Chowk.'}
              </p>
              {models.length > 0 ? (
                <Button
                  variant="outline"
                  onClick={() => setQuery('')}
                  className="mt-3 min-h-11 border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white"
                >
                  Clear search
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((m) => (
                <MotorcycleCard key={m.modelSlug} model={m} />
              ))}
            </div>
          )}
        </div>
      </section>
    </article>
  );
}
