'use client';

// Public motorcycle listing card — renders one staff-published listing
// (PublicMotorcycleCard from /api/public/website/motorcycles). The card is
// clickable (keyboard friendly) and the inner "View details" button stops
// propagation. Content (photo, price, discount, highlights) is exactly what
// staff curate in the Website Management module.

import type { PublicMotorcycleCard } from '@/lib/backend/types';
import { assetUrl } from '@/lib/backend/client';
import { formatNpr } from '@/lib/format';
import { SafeImage } from '@/components/SafeImage';
import { Button } from '@/components/ui/button';
import { useApp } from '@/components/providers/AppProvider';
import { cn } from '@/lib/utils';

/** Mono price line: final price (after discount), with strikethrough base when discounted. */
export function formatPublicPrice(
  price: number | null,
  basePrice: number | null,
  discountPercent: number,
): { final: string | null; base: string | null; percent: number } {
  if (price === null) return { final: null, base: null, percent: 0 };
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
  const { navigate } = useApp();
  const open = () => navigate({ page: 'motorcycle-detail', slug: listing.id });
  const label = [listing.brand, listing.model].filter(Boolean).join(' ') || 'Motorcycle';
  const cover = listing.images[0] ?? null;
  const priceLine = formatPublicPrice(listing.price, listing.basePrice, listing.discountPercent);
  const meta = [listing.variant, listing.color !== listing.variant ? listing.color : null]
    .filter(Boolean)
    .join(' · ');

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
      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-xl border border-line bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2"
    >
      <div className="relative overflow-hidden">
        <SafeImage
          src={assetUrl(cover)}
          alt={label}
          className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {priceLine.percent > 0 ? (
          <span className="absolute left-3 top-3 rounded bg-accent-brand px-2 py-1 font-mono text-[10px] font-bold tracking-[0.15em] text-ink uppercase">
            {priceLine.percent}% off
          </span>
        ) : null}
        {listing.availability === 'RESERVED' ? (
          <span className="absolute right-3 top-3 rounded bg-ink/85 px-2 py-1 font-mono text-[10px] font-bold tracking-[0.15em] text-white uppercase">
            Reserved
          </span>
        ) : null}
      </div>
      <div className={cn('flex flex-1 flex-col gap-2 p-4', compact && 'gap-1.5')}>
        <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#687780]">
          {listing.brand ?? 'CFMoto'} · {listing.year ?? ''}
        </span>
        <h3 className="font-serif text-lg font-semibold text-ink">{listing.model ?? label}</h3>
        {meta && !compact ? (
          <p className="text-xs text-[#687780]">{meta}</p>
        ) : null}
        <div className="flex flex-wrap items-baseline gap-2">
          {priceLine.base ? (
            <span className="text-xs text-[#687780] line-through">{priceLine.base}</span>
          ) : null}
          <p className="font-mono font-semibold text-ink">
            {priceLine.final ?? 'Price on request'}
          </p>
        </div>
        {!compact && listing.highlights.length > 0 ? (
          <ul className="mt-1 space-y-1">
            {listing.highlights.slice(0, 2).map((h, i) => (
              <li key={i} className="flex items-start gap-1.5 text-xs text-[#56646D]">
                <span aria-hidden className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent-brand" />
                {h}
              </li>
            ))}
          </ul>
        ) : null}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
          <span className="text-xs text-[#687780]">
            {listing.availability === 'AVAILABLE' ? 'Available now' : 'Reserved — more coming'}
          </span>
          <span className="flex items-center gap-1.5">
            {listing.availability === 'AVAILABLE' ? (
              <Button
                size="sm"
                variant="ghost"
                className="min-h-9 px-2.5 text-xs text-accent-strong hover:bg-accent-wash hover:text-accent-strong"
                onClick={(e) => {
                  e.stopPropagation();
                  navigate({ page: 'test-ride', prefillUnitId: listing.id });
                }}
              >
                Test ride
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="outline"
              className="min-h-9 px-3 text-xs"
              onClick={(e) => {
                e.stopPropagation();
                open();
              }}
            >
              Details
            </Button>
          </span>
        </div>
      </div>
    </article>
  );
}
