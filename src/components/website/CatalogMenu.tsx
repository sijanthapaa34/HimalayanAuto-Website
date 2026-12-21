'use client';

// Full-screen catalog selector panel (soft-sky editorial style) shared by the
// Models, Accessories and Spare Parts nav items. Opens beneath the sticky
// header when the matching nav item is clicked: left rail = the grouping
// (BRANDS for models, CATEGORIES for gear), centre = big title + DISCOVER (→
// listing page), right = one text row per model / product.
//
// Data comes straight from the staff-managed website module (public reads):
//   models      → websiteService.motorcycles()  (published listings grouped by brand+model)
//   accessories → websiteService.products('ACCESSORY')
//   parts       → websiteService.products('SPARE_PART')
// Product rows link to their public detail URLs; DISCOVER opens a category
// listing URL for the active rail selection.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, TriangleAlert, X } from 'lucide-react';
import { websiteService } from '@/lib/backend/services';
import type { PublicProductCard } from '@/lib/backend/types';
import { formatNpr } from '@/lib/format';
import type { WebsiteRoute } from '@/lib/types';
import {
  motorcycleEntitySlug, productEntitySlug,} from '@/lib/website-routes';
import { RouteLink } from '@/components/website/RouteLink';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

/** One MODEL distilled from its published listings (brand + model key). */
interface ModelGroup {
  key: string;
  brand: string;
  name: string;
  slug: string;
  priceMin: number | null;
  priceMax: number | null;
  unitCount: number;
}

/** Group published model listings by model name for the catalog menu. */
function groupListingsByModel(listings: PublicMotorcycleCard2[]): ModelGroup[] {
  const byKey = new Map<string, ModelGroup>();
  for (const l of listings) {
    const brand = l.brand ?? 'CFMoto';
    const name = l.model ?? 'Motorcycle';
    const key = `${brand}::${name}`.toLowerCase();
    let entry = byKey.get(key);
    if (!entry) {
      entry = {key,
              brand,
              name,
              slug: l.slug,
              priceMin: null,
              priceMax: null,
              unitCount: 0,
            };
      byKey.set(key, entry);
    }
    // Count variants as the available configurations
    entry.unitCount = l.variants.length;
    // Use basePrice (lowest variant price) for the range
    if (l.basePrice !== null) {
      entry.priceMin = entry.priceMin === null ? l.basePrice : Math.min(entry.priceMin, l.basePrice);
      entry.priceMax = entry.priceMax === null ? l.basePrice : Math.max(entry.priceMax, l.basePrice);
    }
  }
  return Array.from(byKey.values());
}

function formatPriceRange(min: number | null, max: number | null): string {
  if (min === null || max === null) return 'Price on request';
  if (min === max) return formatNpr(min);
  return `NPR ${min.toLocaleString('en-IN')} – ${max.toLocaleString('en-IN')}`;
}

export type MenuVariant = 'models' | 'accessories' | 'parts';

type PublicMotorcycleCard2 = import('@/lib/backend/types').PublicMotorcycleCard;

type CatalogData =
  | { kind: 'models'; models: ModelGroup[] }
  | { kind: 'items'; items: PublicProductCard[] };

interface RailEntry {
  key: string;
  label: string;
}

interface Row {
  key: string;
  label: string;
  meta: string;
  dim: boolean;
  route: WebsiteRoute;
}

const CONFIG: Record<
  MenuVariant,
  {
    dialogLabel: string;
    familiesLabel: string;
    itemsLabel: (group: string) => string;
    emptyText: string;
    loadError: string;
    discoverPage: 'motorcycles' | 'accessories' | 'parts';
  }
> = {
  models: {
    dialogLabel: 'Models selector',
    familiesLabel: 'Brands',
    itemsLabel: (b) => `${b} models`,
    emptyText: 'Our model lineup is being updated — please check back soon.',
    loadError: 'Failed to load models.',
    discoverPage: 'motorcycles',
  },
  accessories: {
    dialogLabel: 'Accessories selector',
    familiesLabel: 'Accessory categories',
    itemsLabel: (c) => `${c} accessories`,
    emptyText: 'Our accessory range is being updated — please check back soon.',
    loadError: 'Failed to load accessories.',
    discoverPage: 'accessories',
  },
  parts: {
    dialogLabel: 'Spare parts selector',
    familiesLabel: 'Spare part categories',
    itemsLabel: (c) => `${c} parts`,
    emptyText: 'Our spare parts range is being updated — please check back soon.',
    loadError: 'Failed to load spare parts.',
    discoverPage: 'parts',
  },
};

async function fetchCatalog(variant: MenuVariant): Promise<CatalogData> {
  if (variant === 'models') {
    const listings = await websiteService.motorcycles();
    return { kind: 'models', models: groupListingsByModel(Array.isArray(listings) ? listings : []) };
  }
  const items = await websiteService.products(variant === 'accessories' ? 'ACCESSORY' : 'SPARE_PART');
  return { kind: 'items', items: Array.isArray(items) ? items : [] };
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
  const cfg = CONFIG[variant];
  const [cache, setCache] = useState<Partial<Record<MenuVariant, CatalogData>>>({});
  const inFlightRef = useRef<MenuVariant | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);

  // Reset the selection when the nav variant changes (render-phase state
  // adjustment, per the React docs). Cached data survives per variant.
  const [renderedVariant, setRenderedVariant] = useState(variant);
  if (renderedVariant !== variant) {
    setRenderedVariant(variant);
    setActive(null);
    setError(null);
  }

  // Lazily load the catalogue the first time the panel opens per variant.
  // The in-flight marker is a ref (not state) so re-running this effect when
  // the cache updates can never cancel the request via the cleanup race.
  useEffect(() => {
    if (!open || cache[variant] || inFlightRef.current) return;
    inFlightRef.current = variant;
    let alive = true;
    (async () => {
      try {
        const data = await fetchCatalog(variant);
        if (!alive) return;
        setCache((c) => ({ ...c, [variant]: data }));
        setError(null);
      } catch (err) {
        if (!alive) return;
        setError(err instanceof Error ? err.message : cfg.loadError);
      } finally {
        inFlightRef.current = null;
      }
    })();
    return () => {
      alive = false;
    };
  }, [open, variant, cache, cfg.loadError, reloadKey]);

  // Escape closes the panel while it is open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const data = cache[variant];
  const loading = open && !data && !error;

  // Left rail: brands for models, categories for gear.
  const rail = useMemo<RailEntry[]>(() => {
    if (!data) return [];
    if (data.kind === 'models') {
      const brands: string[] = [];
      for (const m of data.models) {
        if (!brands.includes(m.brand)) brands.push(m.brand);
      }
      return brands.map((b) => ({ key: b, label: b }));
    }
    const seen = new Map<string, string>();
    for (const item of data.items) {
      if (!item.categoryName) continue;
      if (!seen.has(item.categoryName)) {
        seen.set(item.categoryName, item.categoryName);
      }
    }
    return Array.from(seen.entries()).map(([slug, name]) => ({ key: slug, label: name }));
  }, [data]);

  const current = active && rail.some((e) => e.key === active) ? active : (rail[0]?.key ?? null);
  const currentLabel = rail.find((e) => e.key === current)?.label ?? '';

  // Right rows: one per model (grouped units) or per product.
  const rows = useMemo<Row[]>(() => {
    if (!data || !current) return [];
    if (data.kind === 'models') {
      return data.models
        .filter((m) => m.brand === current)
        .map((m) => ({
          key: m.key,
          label: m.name,
          meta: `${m.unitCount} variant${m.unitCount === 1 ? '' : 's'} · ${formatPriceRange(m.priceMin, m.priceMax)}`,
          dim: false,
          route: {
                  page: 'motorcycle-detail',
                  slug: m.slug,
                  entitySlug: motorcycleEntitySlug(m.brand, m.name),
                },
        }));
    }
    return data.items
      .filter((i) => i.categoryName === current)
      .map((i) => ({
        key: i.id,
        label: i.name,
        meta: i.price !== null ? formatNpr(i.price) : 'Price on request',
        dim: !i.inStock,
        route: {
          page: 'product-detail',
          slug: i.id,
          entitySlug: productEntitySlug(i.name),
          productType: i.itemType,
        },
      }));
  }, [data, current]);

  const discoverRoute: WebsiteRoute = {
    page: cfg.discoverPage,
    ...(variant !== 'models' && current ? { category: current } : {}),
  };

  const retry = useCallback(() => {
    setError(null);
    setCache((c) => ({ ...c, [variant]: undefined }));
    setReloadKey((k) => k + 1);
  }, [variant]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label={cfg.dialogLabel}
      tabIndex={-1}
      className="absolute inset-x-0 top-full z-30 h-[calc(100vh-4rem)] overflow-y-auto bg-page text-ink shadow-2xl outline-none"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label={`Close ${cfg.dialogLabel}`}
        className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-line text-ink/60 transition-colors hover:border-accent-brand hover:text-accent-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand md:right-5"
      >
        <X className="h-5 w-5" aria-hidden />
      </button>

      {error ? (
        <div className="flex min-h-full flex-col items-center justify-center px-4 py-16 text-center">
          <TriangleAlert className="h-8 w-8 text-warn" aria-hidden />
          <p className="mt-3 font-serif text-xl font-semibold">We couldn&apos;t load the catalogue</p>
          <p className="mt-1 text-sm text-ink/60">{error}</p>
          <Button
            onClick={retry}
            className="mt-5 min-h-11 bg-accent-brand px-6 text-ink hover:bg-accent-deep"
          >
            Try again
          </Button>
        </div>
      ) : loading ? (
        <div className="mx-auto grid w-full max-w-[1600px] grid-cols-1 gap-6 px-4 py-16 md:px-6 lg:min-h-full lg:grid-cols-[280px_minmax(0,1fr)_400px]" aria-busy="true">
          <div className="hidden flex-col gap-5 lg:flex" aria-hidden>
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-4 w-36 bg-accent-wash" />
            ))}
          </div>
          <div className="flex flex-col items-center justify-center gap-8 py-10" aria-hidden>
            <Skeleton className="h-16 w-72 bg-accent-wash" />
            <Skeleton className="h-14 w-44 bg-accent-wash" />
          </div>
          <div className="hidden flex-col gap-6 lg:flex" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-4 w-64 bg-accent-wash" />
            ))}
          </div>
        </div>
      ) : !data || rail.length === 0 || !current ? (
        <div className="flex min-h-full flex-col items-center justify-center px-4 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-accent-strong">
            {cfg.dialogLabel.replace(' selector', '')}
          </p>
          <p className="mt-3 max-w-sm text-sm text-ink/60">{cfg.emptyText}</p>
        </div>
      ) : (
        <div className="mx-auto grid w-full max-w-[1600px] grid-cols-1 lg:min-h-full lg:grid-cols-[280px_minmax(0,1fr)_400px]">
          {/* Left rail — brands / categories */}
          <nav aria-label={cfg.familiesLabel} className="border-b border-line lg:border-b-0 lg:border-r">
            <ul className="mr-14 flex gap-2 overflow-x-auto py-4 pl-4 [-ms-overflow-style:none] [scrollbar-width:none] lg:mr-0 lg:flex-col lg:gap-0 lg:overflow-visible lg:px-10 lg:py-14 [&::-webkit-scrollbar]:hidden">
              {rail.map((entry) => {
                const isActive = entry.key === current;
                return (
                  <li key={entry.key} className="shrink-0 lg:w-full">
                    <button
                      type="button"
                      onClick={() => setActive(entry.key)}
                      aria-pressed={isActive}
                      className={cn(
                        'min-h-11 whitespace-nowrap rounded-full border px-4 font-mono text-xs uppercase tracking-[0.18em] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent-brand',
                        'lg:min-h-0 lg:w-full lg:rounded-none lg:border-0 lg:px-0 lg:py-3 lg:text-left lg:tracking-[0.2em]',
                        isActive
                          ? 'border-accent-brand bg-accent-soft font-semibold text-ink lg:bg-transparent lg:font-bold lg:text-accent-strong'
                          : 'border-line text-ink/60 hover:border-accent-brand hover:text-ink',
                      )}
                    >
                      {entry.label.toUpperCase()}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Centre — big title + DISCOVER */}
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center lg:py-10">
            <h2 className="font-mono text-4xl font-bold uppercase leading-[0.95] tracking-tight text-ink break-words sm:text-5xl xl:text-7xl">
              {currentLabel.toUpperCase()}
            </h2>
            <Button
              asChild
              className="mt-10 min-h-14 rounded-none bg-accent-brand px-12 font-mono text-sm font-bold uppercase tracking-[0.25em] text-ink hover:bg-accent-deep"
            >
              <RouteLink route={discoverRoute} onClick={onClose}>Discover</RouteLink>
            </Button>
          </div>

          {/* Right — rows for the active group */}
          <nav aria-label={cfg.itemsLabel(currentLabel)} className="border-t border-line lg:border-l lg:border-t-0">
            <ul className="px-4 py-4 md:px-10 lg:py-14 lg:pr-14">
              {rows.length === 0 ? (
                <li className="py-6 text-sm text-ink/65">{cfg.emptyText}</li>
              ) : (
                rows.map((row) => (
                  <li key={row.key}>
                    <RouteLink
                      route={row.route}
                      onClick={onClose}
                      className={cn(
                        'group -mx-3 flex w-full items-center justify-between gap-4 rounded-md px-3 py-4 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent-brand hover:bg-accent-wash md:py-5',
                        row.dim && 'opacity-55',
                      )}
                    >
                      <span className="min-w-0 text-sm uppercase tracking-[0.14em] text-ink transition-colors group-hover:text-accent-strong md:text-[15px]">
                        {row.label}
                        <span className="whitespace-normal font-mono text-[11px] tracking-[0.16em] text-ink/65">
                          {' '}
                          — {row.meta}
                        </span>
                      </span>
                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-ink/45 transition-all group-hover:translate-x-0.5 group-hover:text-accent-strong"
                        aria-hidden
                      />
                    </RouteLink>
                  </li>
                ))
              )}
            </ul>
          </nav>
        </div>
      )}
    </div>
  );
}
