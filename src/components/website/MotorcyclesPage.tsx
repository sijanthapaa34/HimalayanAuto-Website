'use client';

// Models listing page — the DISCOVER target from the Models selector panel.
// A dark band shows the family chips + title, followed by the matching bikes
// as picture cards. Without a category (e.g. footer link) every model shows.
// Categories are derived live from published inventory, never hardcoded.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { SearchX, TriangleAlert } from 'lucide-react';
import { apiGet } from '@/lib/client-api';
import type { PublicMotorcycle } from '@/lib/types';
import { CATEGORY_LABELS } from '@/lib/public-status';
import { useApp } from '@/components/providers/AppProvider';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { MotorcycleCard } from '@/components/website/MotorcycleCard';
import { cn } from '@/lib/utils';

const catLabel = (category: string) => (CATEGORY_LABELS[category] ?? category).toUpperCase();

export function MotorcyclesPage({ initialCategory }: { initialCategory?: string }) {
  const { navigate } = useApp();
  const [bikes, setBikes] = useState<PublicMotorcycle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [active, setActive] = useState<string | null>(initialCategory ?? null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<{ motorcycles: PublicMotorcycle[] }>('/api/public/motorcycles');
      setBikes(res.motorcycles ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load models.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const categories = useMemo(() => Array.from(new Set(bikes.map((b) => b.category))), [bikes]);
  const current = active && categories.includes(active) ? active : null;
  const models = useMemo(
    () => (current ? bikes.filter((b) => b.category === current) : bikes),
    [bikes, current],
  );

  const title = current ? catLabel(current) : 'All models';
  const countText = current
    ? `${models.length} model${models.length === 1 ? '' : 's'} available at Buddha Chowk`
    : `${models.length} CFMoto model${models.length === 1 ? '' : 's'} available at Buddha Chowk`;

  return (
    <article>
      {/* ── Dark family band ───────────────────────────────────────────── */}
      <section className="bg-ink text-white">
        <div className="mx-auto w-full max-w-7xl px-4 pb-12 pt-10 md:px-6 md:pb-14 md:pt-14">
          <div className="flex gap-2 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => setActive(null)}
              aria-pressed={current === null}
              className={cn(
                'min-h-11 shrink-0 whitespace-nowrap rounded-full border px-4 font-mono text-xs uppercase tracking-[0.18em] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent-brand',
                current === null
                  ? 'border-accent-brand bg-accent-brand text-white'
                  : 'border-white/20 text-white/65 hover:border-white/45 hover:text-white',
              )}
            >
              All models
            </button>
            {categories.map((c) => {
              const isActive = c === current;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setActive(c)}
                  aria-pressed={isActive}
                  className={cn(
                    'min-h-11 shrink-0 whitespace-nowrap rounded-full border px-4 font-mono text-xs uppercase tracking-[0.18em] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent-brand',
                    isActive
                      ? 'border-accent-brand bg-accent-brand text-white'
                      : 'border-white/20 text-white/65 hover:border-white/45 hover:text-white',
                  )}
                >
                  {catLabel(c)}
                </button>
              );
            })}
          </div>

          <h1 className="mt-10 font-mono text-4xl font-bold uppercase leading-[0.95] tracking-tight break-words sm:text-5xl md:text-6xl">
            {title}
          </h1>
          <p className="mt-4 font-mono text-xs uppercase tracking-[0.25em] text-white/55">
            {loading ? 'Loading…' : countText}
          </p>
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
          ) : models.length === 0 ? (
            <div className="flex flex-col items-center rounded-lg border border-line bg-mist px-6 py-14 text-center">
              <SearchX className="h-8 w-8 text-[#6f7578]" aria-hidden />
              <h2 className="mt-3 font-serif text-xl font-semibold text-ink">
                {current ? `No ${title.toLowerCase()} models right now` : 'Our showroom list is being updated'}
              </h2>
              <p className="mt-1 text-sm text-[#6f7578]">
                New stock arrives regularly — please check back soon or contact the showroom.
              </p>
              {current ? (
                <Button variant="outline" onClick={() => setActive(null)} className="mt-5 min-h-11">
                  View all models
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {models.map((mc) => (
                <MotorcycleCard
                  key={mc.id}
                  mc={mc}
                  onOpen={(slug) => navigate({ page: 'motorcycle-detail', slug })}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </article>
  );
}
