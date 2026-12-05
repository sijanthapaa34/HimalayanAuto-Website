'use client';

// Catalog product card (accessories & spare parts). Square image, mono price,
// brand sub-line and a category pill. There is no public detail endpoint for
// products — the parent opens a QuickView dialog via `onOpen`.

import { PackageX } from 'lucide-react';
import type { PublicInventoryItem } from '@/lib/backend/types';
import { assetUrl } from '@/lib/backend/client';
import { formatNpr } from '@/lib/format';
import { SafeImage } from '@/components/SafeImage';
import { cn } from '@/lib/utils';

export function ProductCard({
  item,
  onOpen,
}: {
  item: PublicInventoryItem;
  onOpen?: (item: PublicInventoryItem) => void;
}) {
  const open = () => onOpen?.(item);

  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`Quick view for ${item.name}`}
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
          src={assetUrl(item.imageUrl)}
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
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#6f7578]">
          {item.brandName ?? 'Generic'}
        </span>
        <h3 className="font-serif text-base font-semibold leading-snug text-ink">{item.name}</h3>
        <p className="font-mono font-semibold text-ink">
          {item.sellingPrice !== null ? formatNpr(item.sellingPrice) : 'Price on request'}
        </p>
        <div className="mt-auto pt-2">
          {item.categoryName ? (
            <span className="inline-block rounded-full border border-line bg-mist px-2.5 py-1 text-xs font-medium text-[#4b5257]">
              {item.categoryName}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}
