'use client';

// Full-screen catalog selector panel (KTM style) shared by the Models,
// Accessories and Spare Parts nav items. Opens beneath the sticky header when
// the matching nav item is clicked: left rail = categories (derived live from
// published inventory, never hardcoded), centre = big category title +
// DISCOVER (→ listing page), right = every item in the category as a text
// row (→ detail pages). No product photography in the panel.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronRight, TriangleAlert, X } from 'lucide-react';
import { apiGet } from '@/lib/client-api';
import type { PublicMotorcycle, PublicProduct } from '@/lib/types';
import { CATEGORY_LABELS } from '@/lib/public-status';
import { useApp } from '@/components/providers/AppProvider';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export type MenuVariant = 'models' | 'accessories' | 'parts';

interface MenuItem {
  id: string;
  slug: string;
  category: string;
  label: string;
}

const catLabel = (category: string) => (CATEGORY_LABELS[category] ?? category).toUpperCase();

const CONFIG: Record<
  MenuVariant,
  {
    dialogLabel: string;
    familiesLabel: string;
    itemsLabel: (category: string) => string;
    emptyText: string;
    loadError: string;
    discoverPage: 'motorcycles' | 'accessories' | 'parts';
  }
> = {
  models: {
    dialogLabel: 'Models selector',
    familiesLabel: 'Model families',
    itemsLabel: (c) => `${catLabel(c)} models`,
    emptyText: 'Our model lineup is being updated — please check back soon.',
    loadError: 'Failed to load models.',
    discoverPage: 'motorcycles',
  },
  accessories: {
    dialogLabel: 'Accessories selector',
    familiesLabel: 'Accessory categories',
    itemsLabel: (c) => `${catLabel(c)} accessories`,
    emptyText: 'Our accessory range is being updated — please check back soon.',
    loadError: 'Failed to load accessories.',
    discoverPage: 'accessories',
  },
  parts: {
    dialogLabel: 'Spare parts selector',
    familiesLabel: 'Spare part categories',
    itemsLabel: (c) => `${catLabel(c)} parts`,
    emptyText: 'Our spare parts range is being updated — please check back soon.',
    loadError: 'Failed to load spare parts.',
    discoverPage: 'parts',
  },
};

async function fetchItems(variant: MenuVariant): Promise<MenuItem[]> {
  if (variant === 'models') {
    const res = await apiGet<{ motorcycles: PublicMotorcycle[] }>('/api/public/motorcycles');
    return (res.motorcycles ?? []).map((m) => ({
      id: m.id,
      slug: m.slug,
      category: m.category,
      label: `${m.year} ${m.brand} ${m.name}`.toUpperCase(),
    }));
  }
  const kind = variant === 'accessories' ? 'ACCESSORY' : 'PART';
  const res = await apiGet<{ products: PublicProduct[] }>(`/api/public/products?kind=${kind}`);
  return (res.products ?? []).map((p) => ({
    id: p.id,
    slug: p.slug,
    category: p.category,
    label: p.name.toUpperCase(),
  }));
}

export function CatalogMenu({
  variant,
  open,
  onClose,
}: {
  variant: MenuVariant;
  open: boolean;
  onClose: () => void;
}) {
  const { navigate } = useApp();
  const cfg = CONFIG[variant];
  const [items, setItems] = useState<MenuItem[] | null>(null);
  // Which variant the held `items` belong to — switching nav items refetches
  // instead of showing the previous catalogue.
  const [itemsVariant, setItemsVariant] = useState<MenuVariant | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);

  // Reset the selection and any stale data when the nav variant changes
  // (render-phase state adjustment, per the React docs).
  const [renderedVariant, setRenderedVariant] = useState(variant);
  if (renderedVariant !== variant) {
    setRenderedVariant(variant);
    setActive(null);
    if (itemsVariant !== variant) {
      setItems(null);
      setError(null);
    }
  }

  // Lazily load the catalogue the first time the panel opens per variant.
  useEffect(() => {
    if (!open || itemsVariant === variant) return;
    let alive = true;
    (async () => {
      try {
        const res = await fetchItems(variant);
        if (!alive) return;
        setItems(res);
        setError(null);
        setItemsVariant(variant);
      } catch (err) {
        if (!alive) return;
        setError(err instanceof Error ? err.message : cfg.loadError);
      }
    })();
    return () => {
      alive = false;
    };
  }, [open, variant, itemsVariant, cfg.loadError]);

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
    () => Array.from(new Set((items ?? []).map((i) => i.category))),
    [items],
  );
  const current = active && categories.includes(active) ? active : (categories[0] ?? null);
  const visible = useMemo(
    () => (items ?? []).filter((i) => i.category === current),
    [items, current],
  );

  const discover = useCallback(() => {
    onClose();
    navigate({ page: cfg.discoverPage, category: current ?? undefined });
  }, [cfg, current, navigate, onClose]);

  const openItem = useCallback(
    (slug: string) => {
      onClose();
      navigate({ page: variant === 'models' ? 'motorcycle-detail' : 'product-detail', slug });
    },
    [navigate, onClose, variant],
  );

  const retry = useCallback(() => {
    setError(null);
    setItems(null);
    setItemsVariant(null);
  }, []);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label={cfg.dialogLabel}
      tabIndex={-1}
      className="absolute inset-x-0 top-full z-30 h-[calc(100vh-4rem)] overflow-y-auto bg-ink text-white shadow-2xl outline-none"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label={`Close ${cfg.dialogLabel}`}
        className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 text-white/70 transition-colors hover:border-accent-brand hover:text-accent-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand md:right-5"
      >
        <X className="h-5 w-5" aria-hidden />
      </button>

      {error ? (
        <div className="flex min-h-full flex-col items-center justify-center px-4 py-16 text-center">
          <TriangleAlert className="h-8 w-8 text-warn" aria-hidden />
          <p className="mt-3 font-serif text-xl font-semibold">We couldn&apos;t load the catalogue</p>
          <p className="mt-1 text-sm text-white/60">{error}</p>
          <Button
            onClick={retry}
            className="mt-5 min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep"
          >
            Try again
          </Button>
        </div>
      ) : !items ? (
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
      ) : items.length === 0 || !current ? (
        <div className="flex min-h-full flex-col items-center justify-center px-4 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-accent-brand">
            {cfg.dialogLabel.replace(' selector', '')}
          </p>
          <p className="mt-3 max-w-sm text-sm text-white/60">{cfg.emptyText}</p>
        </div>
      ) : (
        <div className="mx-auto grid w-full max-w-[1600px] grid-cols-1 lg:min-h-full lg:grid-cols-[280px_minmax(0,1fr)_400px]">
          {/* Left rail — categories */}
          <nav aria-label={cfg.familiesLabel} className="border-b border-white/10 lg:border-b-0 lg:border-r">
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

          {/* Centre — big category title + DISCOVER */}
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

          {/* Right — items in the active category */}
          <nav aria-label={cfg.itemsLabel(current)} className="border-t border-white/10 lg:border-l lg:border-t-0">
            <ul className="px-4 py-4 md:px-10 lg:py-14 lg:pr-14">
              {visible.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => openItem(item.slug)}
                    className="group flex w-full items-center justify-between gap-4 rounded px-1 py-4 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent-brand md:py-5"
                  >
                    <span className="text-sm uppercase tracking-[0.14em] text-white/85 transition-colors group-hover:text-accent-brand md:text-[15px]">
                      {item.label}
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
