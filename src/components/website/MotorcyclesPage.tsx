'use client';

// Models page — KTM-style dark category selector. The left rail lists every
// model family (derived live from published inventory), the centre shows the
// active family with a DISCOVER jump, and the right column lists each model
// in the family (click → detail page). Below the selector, the matching
// models render as cards. Categories are never hardcoded — new dashboard
// categories automatically appear here.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronRight, TriangleAlert } from 'lucide-react';
import { apiGet } from '@/lib/client-api';
import type { PublicMotorcycle } from '@/lib/types';
import { CATEGORY_LABELS } from '@/lib/public-status';
import { useApp } from '@/components/providers/AppProvider';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { MotorcycleCard } from '@/components/website/MotorcycleCard';
import { cn } from '@/lib/utils';

const catLabel = (category: string) => (CATEGORY_LABELS[category] ?? category).toUpperCase();

export function MotorcyclesPage() {
  const { navigate } = useApp();
  const [bikes, setBikes] = useState<PublicMotorcycle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [active, setActive] = useState<string | null>(null);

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
  const current = active && categories.includes(active) ? active : (categories[0] ?? null);
  const models = useMemo(
    () => bikes.filter((b) => b.category === current),
    [bikes, current],
  );

  const discover = useCallback(() => {
    document.getElementById('models-showcase')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  // ── Loading ──────────────────────────────────────────────────────────
  if (loading) {
    return (
      <section className="bg-ink text-white" aria-busy="true">
        <div className="mx-auto grid w-full max-w-[1600px] grid-cols-1 gap-6 px-4 py-16 md:px-6 lg:min-h-[calc(100vh-4rem)] lg:grid-cols-[280px_minmax(0,1fr)_400px]">
          <div className="hidden flex-col gap-5 lg:flex" aria-hidden>
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-4 w-36 bg-white/10" />
            ))}
          </div>
          <div className="flex flex-col items-center justify-center gap-8 py-10">
            <Skeleton className="h-16 w-72 bg-white/10" />
            <Skeleton className="h-14 w-44 bg-white/10" />
          </div>
          <div className="hidden flex-col gap-6 lg:flex" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-4 w-64 bg-white/10" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  // ── Error ────────────────────────────────────────────────────────────
  if (error) {
    return (
      <section className="bg-ink py-20 text-white">
        <div className="mx-auto flex w-full max-w-md flex-col items-center rounded-lg border border-white/15 bg-white/5 p-8 text-center">
          <TriangleAlert className="h-8 w-8 text-warn" aria-hidden />
          <h1 className="mt-3 font-serif text-xl font-semibold">We couldn&apos;t load the models</h1>
          <p className="mt-1 text-sm text-white/60">{error} — please try again.</p>
          <Button
            onClick={() => setRetry((r) => r + 1)}
            className="mt-5 min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep"
          >
            Try again
          </Button>
        </div>
      </section>
    );
  }

  // ── Empty inventory ──────────────────────────────────────────────────
  if (bikes.length === 0 || !current) {
    return (
      <section className="bg-ink py-20 text-white">
        <div className="mx-auto max-w-md px-4 text-center md:px-6">
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-accent-brand">Models</p>
          <h1 className="mt-3 font-serif text-2xl font-bold md:text-3xl">
            Our model lineup is being updated
          </h1>
          <p className="mt-2 text-sm text-white/60">
            New CFMoto models arrive regularly — please check back soon or contact the showroom.
          </p>
        </div>
      </section>
    );
  }

  const label = catLabel(current);

  return (
    <article>
      {/* ── Dark category selector (KTM style) ─────────────────────────── */}
      <section className="bg-ink text-white">
        <div className="mx-auto grid w-full max-w-[1600px] grid-cols-1 lg:min-h-[calc(100vh-4rem)] lg:grid-cols-[280px_minmax(0,1fr)_400px]">
          {/* Left rail — model families */}
          <nav
            aria-label="Model families"
            className="border-b border-white/10 lg:border-b-0 lg:border-r"
          >
            <ul className="flex gap-2 overflow-x-auto px-4 py-4 [-ms-overflow-style:none] [scrollbar-width:none] lg:flex-col lg:gap-0 lg:overflow-visible lg:px-10 lg:py-14 [&::-webkit-scrollbar]:hidden">
              {categories.map((c) => {
                const isActive = c === current;
                return (
                  <li key={c} className="shrink-0 lg:w-full">
                    <button
                      type="button"
                      onClick={() => setActive(c)}
                      aria-pressed={isActive}
                      className={cn(
                        'min-h-11 whitespace-nowrap rounded-full border px-4 font-mono text-xs uppercase tracking-[0.18em] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent-brand',
                        'lg:min-h-0 lg:w-full lg:rounded-none lg:border-0 lg:px-0 lg:py-3 lg:text-left lg:tracking-[0.2em]',
                        isActive
                          ? 'border-accent-brand bg-accent-brand text-white lg:bg-transparent lg:text-accent-brand'
                          : 'border-white/20 text-white/65 hover:border-white/45 hover:text-white',
                      )}
                    >
                      {catLabel(c)}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Centre — big family title + DISCOVER */}
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center lg:py-10">
            <h1 className="font-mono text-4xl font-bold uppercase leading-[0.95] tracking-tight text-white break-words sm:text-5xl xl:text-7xl">
              {label}
            </h1>
            <Button
              onClick={discover}
              className="mt-10 min-h-14 rounded-none bg-accent-brand px-12 font-mono text-sm font-bold uppercase tracking-[0.25em] text-white hover:bg-accent-deep"
            >
              Discover
            </Button>
          </div>

          {/* Right — models in the active family */}
          <nav
            aria-label={`${label} models`}
            className="border-t border-white/10 lg:border-l lg:border-t-0"
          >
            <ul className="px-4 py-4 md:px-10 lg:py-14 lg:pr-14">
              {models.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'motorcycle-detail', slug: m.slug })}
                    className="group flex w-full items-center justify-between gap-4 rounded px-1 py-4 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent-brand md:py-5"
                  >
                    <span className="text-sm uppercase tracking-[0.14em] text-white/85 transition-colors group-hover:text-accent-brand md:text-[15px]">
                      {m.year} {m.brand.toUpperCase()} {m.name.toUpperCase()}
                    </span>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-white/30 transition-all group-hover:translate-x-0.5 group-hover:text-accent-brand"
                      aria-hidden
                    />
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </section>

      {/* ── Showcase grid (DISCOVER target) ────────────────────────────── */}
      <section id="models-showcase" className="scroll-mt-16 bg-white py-14 md:py-20">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.25em] text-accent-brand">
                {models.length} model{models.length === 1 ? '' : 's'} available at Buddha Chowk
              </p>
              <h2 className="mt-2 font-serif text-3xl font-bold text-ink md:text-4xl">{label}</h2>
            </div>
            <p className="max-w-sm text-sm text-[#6f7578]">
              Every model is sold with genuine CFMoto warranty and service support from our
              Buddha Chowk showroom.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {models.map((mc) => (
              <MotorcycleCard
                key={mc.id}
                mc={mc}
                onOpen={(slug) => navigate({ page: 'motorcycle-detail', slug })}
              />
            ))}
          </div>
        </div>
      </section>
    </article>
  );
}
