'use client';

// Catalog product card (accessories & spare parts) — renders one staff-
// visible product from the website module (GET /api/public/website/products).
// Square image, mono price, brand sub-line and a category pill. The card is
// clickable (navigates to the DETAIL page via `onOpen`) and carries two
// explicit actions — "Details" and "Enquire" — so the customer never has to
// guess how to act on a product. `onEnquire` is optional: surfaces without a
// contact prefill simply omit it.

import { MessagesSquare, PackageX } from 'lucide-react';
import type { PublicProductCard as ProductCardData } from '@/lib/backend/types';
import { assetUrl } from '@/lib/backend/client';
import { formatNpr } from '@/lib/format';
import { SafeImage } from '@/components/SafeImage';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function ProductCard({
  item,
  onOpen,
  onEnquire,
}: {
  item: ProductCardData;
  onOpen?: (item: ProductCardData) => void;
  /** Optional quick-enquiry path (contact form prefilled with this product). */
  onEnquire?: (item: ProductCardData) => void;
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
      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-xl border border-line bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2"
    >
      <div className="relative overflow-hidden">
        <SafeImage
          src={assetUrl(item.images[0] ?? null)}
          alt={item.name}
          className={cn(
            'aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]',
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
          <span className="absolute right-3 top-3 rounded bg-accent-brand px-2 py-1 font-mono text-[10px] font-bold tracking-[0.15em] text-ink uppercase shadow-sm">
            Featured
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#687780]">
          {item.brand ?? 'Generic'}
        </span>
        <h3 className="font-serif text-base font-semibold leading-snug text-ink">{item.name}</h3>
        <div className="flex flex-wrap items-baseline gap-2 pt-0.5">
          <p className="font-mono text-[15px] font-semibold text-ink">
            {item.price !== null ? formatNpr(item.price) : 'Price on request'}
          </p>
          {item.warrantyMonths ? (
            <span className="text-[11px] font-medium text-[#687780]">· {item.warrantyMonths}-mo warranty</span>
          ) : null}
          {/* Availability: out-of-stock items carry the dark overlay badge on
              the photo; in-stock ones get this quiet confirmation line. */}
          {item.inStock ? (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#687780]">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-ok" /> In stock
            </span>
          ) : null}
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
          {item.categoryName ? (
            <span className="inline-block rounded-full border border-line bg-mist px-2.5 py-1 text-xs font-medium text-[#56646D]">
              {item.categoryName}
            </span>
          ) : (
            <span />
          )}
          <span className="flex items-center gap-1.5">
            {onEnquire ? (
              <Button
                size="sm"
                variant="ghost"
                className="min-h-9 px-2.5 text-xs text-accent-strong hover:bg-accent-wash hover:text-accent-strong"
                onClick={(e) => {
                  e.stopPropagation();
                  onEnquire(item);
                }}
              >
                <MessagesSquare className="h-3.5 w-3.5" aria-hidden />
                Enquire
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
