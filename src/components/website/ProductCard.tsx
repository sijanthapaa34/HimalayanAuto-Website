'use client';

// Catalog product card (accessories & spare parts) — renders one staff-
// visible product from the website module (GET /api/public/website/products).
// Square image, mono price, brand sub-line and a category pill. Selecting
// the card navigates to the product DETAIL page via `onOpen`.

import { PackageX } from 'lucide-react';
import type { PublicProductCard as ProductCardData } from '@/lib/backend/types';
import { assetUrl } from '@/lib/backend/client';
import { formatNpr } from '@/lib/format';
import { SafeImage } from '@/components/SafeImage';
import { cn } from '@/lib/utils';

export function ProductCard({
  item,
  onOpen,
}: {
  item: ProductCardData;
  onOpen?: (item: ProductCardData) => void;
}) {
  const open = () => onOpen?.(item);

  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`View details for ${item.name}`}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      }}
      className="group flex cursor-pointer flex-col overflow-hidden rounded-lg border border-line bg-white transition duration-200 hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2"
    >
      <div className="relative overflow-hidden">
        <SafeImage
          src={assetUrl(item.images[0] ?? null)}
          alt={item.name}
          className={cn(
            'aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]',
            !item.inStock && 'grayscale',
          )}
        />
        {!item.inStock ? (
          <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-ink/85 px-2.5 py-1 text-xs font-medium text-white">
            <PackageX className="h-3.5 w-3.5" aria-hidden />
            Out of stock
          </span>
        ) : null}
        {item.featured ? (
          <span className="absolute right-3 top-3 rounded bg-accent-brand px-2 py-1 font-mono text-[10px] font-bold tracking-[0.15em] text-white uppercase">
            Featured
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#6E6E6E]">
          {item.brand ?? 'Generic'}
        </span>
        <h3 className="font-serif text-base font-semibold leading-snug text-ink">{item.name}</h3>
        <p className="font-mono font-semibold text-ink">
          {item.price !== null ? formatNpr(item.price) : 'Price on request'}
        </p>
        <div className="mt-auto pt-2">
          {item.categoryName ? (
            <span className="inline-block rounded-full border border-line bg-mist px-2.5 py-1 text-xs font-medium text-[#545454]">
              {item.categoryName}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}
