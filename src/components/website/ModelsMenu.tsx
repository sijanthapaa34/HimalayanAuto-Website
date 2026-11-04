'use client';

// Full-screen "Models" selector panel (KTM style). Opens beneath the sticky
// header when the Models nav item is clicked. Left rail = model families,
// centre = big family title + DISCOVER (→ listing page), right = every model
// in the family (→ detail pages). Inventory is fetched once per session and
// cached; families are derived live, never hardcoded.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronRight, TriangleAlert, X } from 'lucide-react';
import { apiGet } from '@/lib/client-api';
import type { PublicMotorcycle } from '@/lib/types';
import { CATEGORY_LABELS } from '@/lib/public-status';
import { useApp } from '@/components/providers/AppProvider';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

const catLabel = (category: string) => (CATEGORY_LABELS[category] ?? category).toUpperCase();

export function ModelsMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { navigate } = useApp();
  const [bikes, setBikes] = useState<PublicMotorcycle[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);

  // Lazily load the inventory the first time the panel opens.
  useEffect(() => {
    if (!open || bikes) return;
    let alive = true;
    (async () => {
      try {
        const res = await apiGet<{ motorcycles: PublicMotorcycle[] }>('/api/public/motorcycles');
        if (!alive) return;
        setBikes(res.motorcycles ?? []);
      } catch (err) {
        if (!alive) return;
        setError(err instanceof Error ? err.message : 'Failed to load models.');
      }
    })();
    return () => {
      alive = false;
    };
  }, [open, bikes]);

  // Escape closes the panel while it is open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const categories = useMemo(
    () => Array.from(new Set((bikes ?? []).map((b) => b.category))),
    [bikes],
  );
  const current = active && categories.includes(active) ? active : (categories[0] ?? null);
  const models = useMemo(
    () => (bikes ?? []).filter((b) => b.category === current),
    [bikes, current],
  );

  const discover = useCallback(() => {
    onClose();
    navigate({ page: 'motorcycles', category: current ?? undefined });
  }, [current, navigate, onClose]);

  const openModel = useCallback(
    (slug: string) => {
      onClose();
      navigate({ page: 'motorcycle-detail', slug });
    },
    [navigate, onClose],
  );

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Models selector"
      tabIndex={-1}
      className="absolute inset-x-0 top-full z-30 h-[calc(100vh-4rem)] overflow-y-auto bg-ink text-white shadow-2xl outline-none"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close models selector"
        className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 text-white/70 transition-colors hover:border-accent-brand hover:text-accent-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand md:right-5"
      >
        <X className="h-5 w-5" aria-hidden />
      </button>

      {error ? (
        <div className="flex min-h-full flex-col items-center justify-center px-4 py-16 text-center">
          <TriangleAlert className="h-8 w-8 text-warn" aria-hidden />
          <p className="mt-3 font-serif text-xl font-semibold">We couldn&apos;t load the models</p>
          <p className="mt-1 text-sm text-white/60">{error}</p>
          <Button
            onClick={() => {
              setError(null);
              setBikes(null);
            }}
            className="mt-5 min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep"
          >
            Try again
          </Button>
        </div>
      ) : !bikes ? (
        <div className="mx-auto grid w-full max-w-[1600px] grid-cols-1 gap-6 px-4 py-16 md:px-6 lg:min-h-full lg:grid-cols-[280px_minmax(0,1fr)_400px]" aria-busy="true">
          <div className="hidden flex-col gap-5 lg:flex" aria-hidden>
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-4 w-36 bg-white/10" />
            ))}
          </div>
          <div className="flex flex-col items-center justify-center gap-8 py-10" aria-hidden>
            <Skeleton className="h-16 w-72 bg-white/10" />
            <Skeleton className="h-14 w-44 bg-white/10" />
          </div>
          <div className="hidden flex-col gap-6 lg:flex" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-4 w-64 bg-white/10" />
            ))}
          </div>
        </div>
      ) : bikes.length === 0 || !current ? (
        <div className="flex min-h-full flex-col items-center justify-center px-4 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-accent-brand">Models</p>
          <p className="mt-3 max-w-sm text-sm text-white/60">
            Our model lineup is being updated — please check back soon.
          </p>
        </div>
      ) : (
        <div className="mx-auto grid w-full max-w-[1600px] grid-cols-1 lg:min-h-full lg:grid-cols-[280px_minmax(0,1fr)_400px]">
          {/* Left rail — model families */}
          <nav aria-label="Model families" className="border-b border-white/10 lg:border-b-0 lg:border-r">
            <ul className="mr-14 flex gap-2 overflow-x-auto py-4 pl-4 [-ms-overflow-style:none] [scrollbar-width:none] lg:mr-0 lg:flex-col lg:gap-0 lg:overflow-visible lg:px-10 lg:py-14 [&::-webkit-scrollbar]:hidden">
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
            <h2 className="font-mono text-4xl font-bold uppercase leading-[0.95] tracking-tight text-white break-words sm:text-5xl xl:text-7xl">
              {catLabel(current)}
            </h2>
            <Button
              onClick={discover}
              className="mt-10 min-h-14 rounded-none bg-accent-brand px-12 font-mono text-sm font-bold uppercase tracking-[0.25em] text-white hover:bg-accent-deep"
            >
              Discover
            </Button>
          </div>

          {/* Right — models in the active family */}
          <nav aria-label={`${catLabel(current)} models`} className="border-t border-white/10 lg:border-l lg:border-t-0">
            <ul className="px-4 py-4 md:px-10 lg:py-14 lg:pr-14">
              {models.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => openModel(m.slug)}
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
      )}
    </div>
  );
}
