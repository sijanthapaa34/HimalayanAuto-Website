'use client';

// Motorcycle showroom card — used on the home page and the lineup grid.
// The card represents a MODEL (units grouped by modelSlug, see
// `groupUnitsByModel`); the whole card is clickable (keyboard friendly) and
// the inner "View details" button stops propagation.

import type { PublicMotorcycle } from '@/lib/backend/types';
import { formatNpr } from '@/lib/format';
import { assetUrl } from '@/lib/backend/client';
import { SafeImage } from '@/components/SafeImage';
import { Button } from '@/components/ui/button';
import { useApp } from '@/components/providers/AppProvider';

/** One MODEL distilled from its AVAILABLE physical units. */
export interface ModelSummary {
  modelSlug: string;
  /** modelName */
  name: string;
  /** brandName */
  brand: string;
  /** modelYear */
  year: number;
  /** First non-null imageUrl across the model's units. */
  image: string | null;
  /** Unique color values across units (in encounter order). */
  colors: string[];
  priceMin: number | null;
  priceMax: number | null;
  /** How many physical AVAILABLE units exist for this model. */
  unitCount: number;
}

/**
 * Group public motorcycle UNITS (one row per physical bike) into model
 * summaries keyed by modelSlug. Prices are aggregated across units with a
 * known sellingPrice; models without any price stay null (→ "Price on
 * request").
 */
export function groupUnitsByModel(units: PublicMotorcycle[]): ModelSummary[] {
  const bySlug = new Map<string, ModelSummary & { seenColors: Set<string> }>();
  for (const u of units) {
    let entry = bySlug.get(u.modelSlug);
    if (!entry) {
      entry = {
        modelSlug: u.modelSlug,
        name: u.modelName,
        brand: u.brandName,
        year: u.modelYear,
        image: null,
        colors: [],
        priceMin: null,
        priceMax: null,
        unitCount: 0,
        seenColors: new Set<string>(),
      };
      bySlug.set(u.modelSlug, entry);
    }
    entry.unitCount += 1;
    if (entry.image === null && u.imageUrl) entry.image = u.imageUrl;
    if (u.color && !entry.seenColors.has(u.color)) {
      entry.seenColors.add(u.color);
      entry.colors.push(u.color);
    }
    if (u.sellingPrice !== null) {
      entry.priceMin = entry.priceMin === null ? u.sellingPrice : Math.min(entry.priceMin, u.sellingPrice);
      entry.priceMax = entry.priceMax === null ? u.sellingPrice : Math.max(entry.priceMax, u.sellingPrice);
    }
  }
  return Array.from(bySlug.values()).map(({ seenColors: _seen, ...model }) => model);
}

/** Mono price line for a model: single price, range, or "Price on request". */
export function formatPriceRange(min: number | null, max: number | null): string {
  if (min === null || max === null) return 'Price on request';
  if (min === max) return formatNpr(min);
  return `NPR ${formatNpr(min, { withPrefix: false })} – ${formatNpr(max, { withPrefix: false })}`;
}

export function MotorcycleCard({ model }: { model: ModelSummary }) {
  const { navigate } = useApp();
  const open = () => navigate({ page: 'motorcycle-detail', slug: model.modelSlug });
  const label = `${model.brand} ${model.name}`;
  const variants = model.colors.length;

  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`View details for ${label}`}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      }}
      className="group flex cursor-pointer flex-col overflow-hidden rounded-lg border border-line bg-white transition duration-200 hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2"
    >
      <div className="overflow-hidden">
        <SafeImage
          src={assetUrl(model.image)}
          alt={label}
          className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02] group-hover:animate-[kenburns_12s_ease-out_forwards]"
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#6f7578]">
          {model.brand} · {model.year}
        </span>
        <h3 className="font-serif text-lg font-semibold text-ink">{model.name}</h3>
        <p className="font-mono font-semibold text-ink">{formatPriceRange(model.priceMin, model.priceMax)}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
          <span className="text-xs text-[#6f7578]">
            {variants} color variant{variants === 1 ? '' : 's'} · {model.unitCount} unit
            {model.unitCount === 1 ? '' : 's'}
          </span>
          <Button
            size="sm"
            variant="outline"
            className="min-h-9"
            onClick={(e) => {
              e.stopPropagation();
              open();
            }}
          >
            View details
          </Button>
        </div>
      </div>
    </article>
  );
}
