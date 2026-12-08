'use client';

// Public PRODUCT detail page — one staff-visible accessory / spare part,
// opened by selecting a product card anywhere on the site.
//
// Data source (the contract, see src/lib/backend/types.ts):
// - websiteService.productDetail(id) → PublicProductDetail (GET
//   /api/public/website/products/{id}): the staff-curated website photos,
//   public description, public price and the Product Attributes rows
//   (Attribute | Value) maintained in the staff Website Management module.
//
// Structure: ink breadcrumb band (back to Accessories / Spare parts), photo
// gallery with thumbnails + the buy-info column (price, stock, warranty,
// description, reserve CTAs), a full-width Product Attributes table and a
// cross-links band. No cart — customers reserve via inquiry or phone.

import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  MessagesSquare,
  Package,
  PackageX,
  Phone,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react';
import { websiteService } from '@/lib/backend/services';
import { ApiError, assetUrl } from '@/lib/backend/client';
import type { PublicProductDetail } from '@/lib/backend/types';
import { formatNpr } from '@/lib/format';
import { SHOWROOM } from '@/lib/site-identity';
import { useApp } from '@/components/providers/AppProvider';
import { SafeImage } from '@/components/SafeImage';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

type LoadState = 'loading' | 'ready' | 'error' | 'not-found';

export function ProductDetailPage({ slug }: { slug: string }) {
  const { navigate } = useApp();
  const [status, setStatus] = useState<LoadState>('loading');
  const [product, setProduct] = useState<PublicProductDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [photo, setPhoto] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      setStatus('loading');
      setProduct(null);
      setPhoto(0);
      window.scrollTo({ top: 0 });
      try {
        const p = await websiteService.productDetail(slug);
        if (!alive) return;
        setProduct(p);
        document.title = `${p.name} — ${SHOWROOM.name}`;
        setStatus('ready');
      } catch (err) {
        if (!alive) return;
        if (err instanceof ApiError && err.status === 404) {
          setStatus('not-found');
        } else {
          setLoadError(err instanceof Error ? err.message : 'Failed to load this product.');
          setStatus('error');
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [slug, retry]);

  if (status === 'loading') return <DetailSkeleton />;

  if (status === 'not-found' || !product) {
    return (
      <section className="bg-page py-20 md:py-28">
        <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 text-center">
          <PackageX className="h-10 w-10 text-[#97A5AE]" aria-hidden />
          <h1 className="mt-4 font-serif text-2xl font-semibold text-ink">Product not found</h1>
          <p className="mt-2 text-sm text-[#687780]">
            This item is no longer listed on the website. It may have been sold or hidden by our team.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button
              onClick={() => navigate({ page: 'accessories' })}
              className="min-h-11 bg-accent-brand px-5 text-ink hover:bg-accent-deep"
            >
              Browse accessories
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate({ page: 'parts' })}
              className="min-h-11 border-line px-5"
            >
              Browse spare parts
            </Button>
          </div>
        </div>
      </section>
    );
  }

  if (status === 'error') {
    return (
      <section className="bg-page py-20 md:py-28">
        <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 text-center">
          <TriangleAlert className="h-10 w-10 text-warn" aria-hidden />
          <h1 className="mt-4 font-serif text-2xl font-semibold text-ink">
            We couldn&apos;t load this product
          </h1>
          <p className="mt-2 text-sm text-[#687780]">{loadError} — please try again.</p>
          <Button
            onClick={() => setRetry((r) => r + 1)}
            className="mt-6 min-h-11 bg-accent-brand px-6 text-ink hover:bg-accent-deep"
          >
            Try again
          </Button>
        </div>
      </section>
    );
  }

  // ── Ready ────────────────────────────────────────────────────────────────
  const isAccessory = product.itemType === 'ACCESSORY';
  const backPage = isAccessory ? 'accessories' : 'parts';
  const backLabel = isAccessory ? 'Accessories' : 'Spare parts';
  const attributes = product.attributes ?? [];
  const images = product.images.filter(Boolean);
  const current = images[Math.min(photo, Math.max(images.length - 1, 0))] ?? null;

  // Website-only saving: the public price already has any override applied;
  // when it sits under the shop selling price we surface the difference.
  const base = product.basePrice;
  const pct =
    product.price !== null && base !== null && base > 0 && product.price < base
      ? Math.round((1 - product.price / base) * 100)
      : 0;

  return (
    <article>
      {/* ── Ink breadcrumb band ─────────────────────────────────────────── */}
      <section className="border-b border-line bg-mist text-ink">
        <div className="mx-auto w-full max-w-7xl px-4 pb-8 pt-6 md:px-6 md:pb-10 md:pt-8">
          <button
            type="button"
            onClick={() => navigate({ page: backPage })}
            className="inline-flex min-h-11 items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.25em] text-ink/55 outline-none transition-colors hover:text-accent-strong focus-visible:ring-2 focus-visible:ring-accent-brand"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
            {backLabel}
          </button>
          <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.3em] text-accent-strong md:text-xs">
            {isAccessory ? 'Accessory' : 'Spare part'} · SKU {product.sku}
          </p>
          <h1 className="mt-3 max-w-3xl font-serif text-3xl font-bold leading-tight break-words sm:text-4xl md:text-5xl">
            {product.name}
          </h1>
        </div>
      </section>

      {/* ── Gallery + buy info ──────────────────────────────────────────── */}
      <section className="bg-page py-10 md:py-14">
        <div className="mx-auto grid w-full max-w-7xl gap-8 px-4 md:px-6 lg:grid-cols-2 lg:gap-12">
          {/* Photos */}
          <div className="flex flex-col gap-3">
            <div className="overflow-hidden rounded-lg border border-line bg-mist">
              {current ? (
                <SafeImage
                  key={current}
                  src={assetUrl(current)}
                  alt={`${product.name} — photo ${Math.min(photo, images.length - 1) + 1}`}
                  loading="eager"
                  className={cn(
                    'aspect-square w-full object-cover',
                    !product.inStock && 'grayscale',
                  )}
                />
              ) : (
                <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 text-[#97A5AE]">
                  <Package className="h-10 w-10" aria-hidden />
                  <span className="font-mono text-xs uppercase tracking-[0.2em]">No photo yet</span>
                </div>
              )}
            </div>
            {images.length > 1 ? (
              <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {images.map((img, i) => (
                  <button
                    key={img + i}
                    type="button"
                    onClick={() => setPhoto(i)}
                    aria-label={`Show photo ${i + 1} of ${product.name}`}
                    aria-current={i === photo ? 'true' : undefined}
                    className={cn(
                      'h-16 w-16 shrink-0 overflow-hidden rounded-md border outline-none transition focus-visible:ring-2 focus-visible:ring-accent-brand',
                      i === photo ? 'border-accent-brand' : 'border-line opacity-70 hover:opacity-100',
                    )}
                  >
                    <SafeImage src={assetUrl(img)} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Info column */}
          <div className="flex flex-col gap-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#687780]">
              {product.brand ?? 'Generic'}
              {product.categoryName ? ` · ${product.categoryName}` : ''}
              {product.subcategoryName ? ` / ${product.subcategoryName}` : ''}
            </p>

            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-mono text-3xl font-bold text-ink">
                {product.price !== null ? formatNpr(product.price) : 'Price on request'}
              </span>
              {pct > 0 && product.price !== null ? (
                <>
                  <span className="font-mono text-sm text-[#97A5AE] line-through">
                    {formatNpr(base!)}
                  </span>
                  <span className="rounded bg-accent-brand px-2 py-0.5 font-mono text-xs font-bold text-ink">
                    -{pct}%
                  </span>
                </>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-medium',
                  product.inStock ? 'bg-[#5c7f62]/10 text-[#4f7254]' : 'bg-ink/5 text-[#687780]',
                )}
              >
                {product.inStock ? 'In stock' : 'Out of stock'}
              </span>
              {product.warrantyMonths ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-mist px-3 py-1 text-xs font-medium text-[#56646D]">
                  <ShieldCheck className="h-3.5 w-3.5 text-accent-strong" aria-hidden />
                  {product.warrantyMonths} months warranty
                </span>
              ) : null}
            </div>

            {product.description ? (
              <div className="border-t border-line pt-5">
                <h2 className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-[#687780]">
                  Description
                </h2>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#56646D]">
                  {product.description}
                </p>
              </div>
            ) : null}

            <div className="mt-auto flex flex-wrap gap-3 border-t border-line pt-6">
              <Button
                onClick={() => navigate({ page: 'contact', productId: product.id })}
                className="min-h-11 bg-accent-brand px-5 text-ink hover:bg-accent-deep"
              >
                <MessagesSquare className="h-4 w-4" aria-hidden /> Enquire about this{' '}
                {isAccessory ? 'accessory' : 'part'}
              </Button>
              <Button asChild variant="outline" className="min-h-11 border-line px-5">
                <a href={SHOWROOM.phoneHref}>
                  <Phone className="h-4 w-4" aria-hidden /> {SHOWROOM.phone}
                </a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* ── Product Attributes (staff-curated Attribute | Value rows) ───── */}
      {attributes.length > 0 ? (
        <section className="bg-mist py-10 md:py-14" aria-labelledby="product-attributes">
          <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
            <div className="mx-auto max-w-3xl rounded-lg border border-line bg-white p-5 md:p-8">
              <h2
                id="product-attributes"
                className="font-mono text-sm font-bold uppercase tracking-[0.3em] text-ink"
              >
                Product attributes
              </h2>
              <p className="mt-1 text-xs text-[#687780]">
                Specifications provided by the showroom for this item.
              </p>
              <table className="mt-5 w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line">
                    <th
                      scope="col"
                      className="w-2/5 py-2.5 text-left font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#687780]"
                    >
                      Attribute
                    </th>
                    <th
                      scope="col"
                      className="py-2.5 text-left font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#687780]"
                    >
                      Value
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {attributes.map((a, i) => (
                    <tr key={`${a.name}-${i}`} className="border-b border-line/70 last:border-0">
                      <th scope="row" className="py-3 pr-4 text-left align-top font-medium text-ink">
                        {a.name}
                      </th>
                      <td className="py-3 text-[#56646D]">{a.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ) : null}

      {/* ── Cross-links band ────────────────────────────────────────────── */}
      <section className="border-y border-line bg-white py-10 text-ink md:py-12">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-4 md:px-6">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-accent-strong">
              Keep exploring
            </p>
            <p className="mt-2 text-sm text-[#687780]">
              Genuine CFMoto gear and parts, fitted and stocked at Buddha Chowk.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={() => navigate({ page: backPage })}
              className="min-h-11 bg-accent-brand px-5 text-ink hover:bg-accent-deep"
            >
              All {backLabel.toLowerCase()}
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate({ page: 'test-ride' })}
              className="min-h-11 border-line bg-transparent px-5 text-ink hover:bg-accent-wash hover:text-ink"
            >
              Book a test ride
            </Button>
          </div>
        </div>
      </section>
    </article>
  );
}

function DetailSkeleton() {
  return (
    <div aria-hidden>
      <div className="bg-mist px-4 pb-10 pt-8 md:px-6">
        <div className="mx-auto w-full max-w-7xl">
          <Skeleton className="h-4 w-28 bg-ink/10" />
          <Skeleton className="mt-6 h-4 w-40 bg-ink/10" />
          <Skeleton className="mt-3 h-10 w-2/3 bg-ink/10" />
        </div>
      </div>
      <section className="bg-page py-10 md:py-14">
        <div className="mx-auto grid w-full max-w-7xl gap-8 px-4 md:px-6 lg:grid-cols-2 lg:gap-12">
          <Skeleton className="aspect-square w-full rounded-lg" />
          <div className="flex flex-col gap-4">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-9 w-44" />
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-11 w-full max-w-sm" />
          </div>
        </div>
      </section>
    </div>
  );
}
