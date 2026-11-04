'use client';

// Motorcycle showroom card — used on the home page, the inventory grid and
// "you may also like" rails. The whole card is clickable (keyboard friendly),
// the inner View details button stops propagation.

import { Star } from 'lucide-react';
import type { PublicMotorcycle } from '@/lib/types';
import { CATEGORY_LABELS } from '@/lib/public-status';
import { formatNpr } from '@/lib/format';
import { AvailabilityBadge } from '@/components/status-badges';
import { SafeImage } from '@/components/SafeImage';
import { Button } from '@/components/ui/button';

export function MotorcycleCard({ mc, onOpen }: { mc: PublicMotorcycle; onOpen: (slug: string) => void }) {
  const label = `${mc.brand} ${mc.name}`;
  const category = CATEGORY_LABELS[mc.category] ?? mc.category;
  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`View details for ${label}`}
      onClick={() => onOpen(mc.slug)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(mc.slug);
        }
      }}
      className="group flex cursor-pointer flex-col overflow-hidden rounded-lg border border-line bg-white transition duration-200 hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2"
    >
      <div className="overflow-hidden">
        <SafeImage
          src={mc.images[0]}
          alt={`${label} — ${category}`}
          className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs uppercase tracking-wide text-[#6f7578]">{category}</span>
          {mc.featured ? (
            <span className="text-[#a18347]" title="Featured model">
              <Star className="h-4 w-4 fill-[#a18347]" aria-hidden />
              <span className="sr-only">Featured model</span>
            </span>
          ) : null}
        </div>
        <h3 className="font-serif text-lg font-semibold text-ink">{label}</h3>
        <p className="font-mono font-semibold text-ink">
          {formatNpr(mc.priceNpr)}
          <span className="ml-1.5 font-sans text-xs font-normal text-[#6f7578]">ex-showroom, incl. VAT</span>
        </p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
          <AvailabilityBadge availability={mc.availability} label={mc.availabilityLabel} />
          <Button
            size="sm"
            variant="outline"
            className="min-h-9"
            onClick={(e) => {
              e.stopPropagation();
              onOpen(mc.slug);
            }}
          >
            View details
          </Button>
        </div>
      </div>
    </article>
  );
}
