
'use client';

// Public motorcycle model card — renders one published MotorcycleModel.
// The entire card is clickable, with Test Ride and Details controls preserved.

import type { PublicMotorcycleCard } from '@/lib/backend/types';
import { assetUrl } from '@/lib/backend/client';
import { formatNpr } from '@/lib/format';
import { motorcycleEntitySlug } from '@/lib/website-routes';
import { SafeImage } from '@/components/SafeImage';
import { Button } from '@/components/ui/button';
import { RouteLink } from '@/components/website/RouteLink';
import { cn } from '@/lib/utils';

/** Format the starting price from the model card's basePrice. */
export function formatModelStartingPrice(
  basePrice: number | null,
): { final: string | null } {
  if (basePrice === null) return { final: null };

  return {
    final: formatNpr(basePrice),
  };
}

/** Format the starting price line from a model card's basePrice. */
export function formatPublicPrice(
  price: number | null,
  basePrice: number | null,
  discountPercent: number,
): { final: string | null; base: string | null; percent: number } {
  if (price === null) {
    return { final: null, base: null, percent: 0 };
  }

  const pct = Math.max(0, Math.min(100, discountPercent || 0));
  const showBase = pct > 0 && basePrice !== null && basePrice > price;

  return {
    final: formatNpr(price),
    base: showBase ? formatNpr(basePrice) : null,
    percent: showBase ? pct : 0,
  };
}

export function MotorcycleListingCard({
  listing,
  compact = false,
}: {
  listing: PublicMotorcycleCard;
  compact?: boolean;
}) {
  const detailRoute = {
    page: 'motorcycle-detail' as const,
    slug: listing.slug,
    entitySlug: motorcycleEntitySlug(listing.brand, listing.model),
  };

  const label =
    [listing.brand, listing.model].filter(Boolean).join(' ') || 'Motorcycle';

  const cover = listing.images[0] ?? null;
  const startingPrice = formatModelStartingPrice(listing.basePrice);

  // Show the first few color swatches from variants.
  const colorSwatches = listing.variants
    .filter((v) => v.colorHex)
    .slice(0, 4);

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg">

      {/* Full-card clickable navigation overlay */}
      <RouteLink
        route={detailRoute}
        aria-label={`View details for ${label}`}
        className="absolute inset-0 z-10 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-brand"
      >
        <span className="sr-only">
          View details for {label}
        </span>
      </RouteLink>

      {/* Motorcycle image */}
      <div className="relative overflow-hidden">
        <SafeImage
          src={assetUrl(cover)}
          alt={label}
          className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />

        {listing.featured ? (
          <span className="pointer-events-none absolute left-3 top-3 z-20 rounded bg-accent-brand px-2 py-1 font-mono text-[10px] font-bold tracking-[0.15em] text-ink uppercase">
            Featured
          </span>
        ) : null}
      </div>

      {/* Card information */}
      <div className={cn('flex flex-1 flex-col gap-2 p-4', compact && 'gap-1.5')}>

        <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#687780]">
          {listing.brand ?? 'CFMoto'} · {listing.year ?? ''}
        </span>

        <h3 className="font-serif text-lg font-semibold text-ink">
          {listing.model ?? label}
        </h3>

        {/* Color swatches */}
        {!compact && colorSwatches.length > 0 ? (
          <div className="flex items-center gap-1.5">
            {colorSwatches.map((v) => (
              <span
                key={v.id}
                title={v.color ?? v.name}
                className="h-3.5 w-3.5 rounded-full border border-line shadow-sm"
                style={{ backgroundColor: v.colorHex! }}
                aria-hidden
              />
            ))}

            {listing.variants.length > colorSwatches.length ? (
              <span className="font-mono text-[10px] text-[#687780]">
                +{listing.variants.length - colorSwatches.length}
              </span>
            ) : null}
          </div>
        ) : null}

        {/* Starting price */}
        <div className="flex flex-wrap items-baseline gap-2">
          <p className="font-mono font-semibold text-ink">
            {startingPrice.final
              ? `From ${startingPrice.final}`
              : 'Price on request'}
          </p>
        </div>

        {/* Highlights */}
        {!compact && listing.highlights.length > 0 ? (
          <ul className="mt-1 space-y-1">
            {listing.highlights.slice(0, 2).map((h, i) => (
              <li
                key={i}
                className="flex items-start gap-1.5 text-xs text-[#56646D]"
              >
                <span
                  aria-hidden
                  className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent-brand"
                />
                {h}
              </li>
            ))}
          </ul>
        ) : null}

        {/* Footer actions */}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">

          <span className="text-xs text-[#687780]">
            {listing.variants.length === 1
              ? '1 variant available'
              : `${listing.variants.length} variants available`}
          </span>

          {/* These controls sit above the full-card navigation overlay. */}
          <span className="relative z-20 flex items-center gap-1.5">

            <Button
              asChild
              size="sm"
              variant="ghost"
              className="min-h-9 px-2.5 text-xs text-accent-strong hover:bg-accent-wash hover:text-accent-strong"
            >
              <RouteLink route={{ page: 'test-ride' }}>
                Test ride
              </RouteLink>
            </Button>

            <Button
              asChild
              size="sm"
              variant="outline"
              className="min-h-9 px-3 text-xs"
            >
              <RouteLink route={detailRoute}>
                Details
              </RouteLink>
            </Button>

          </span>
        </div>
      </div>
    </article>
  );
}
