'use client';

// Product (accessory / spare part) detail page. Derives the product kind from
// the fetched product itself, resolves compatible motorcycles to name chips,
// and offers WhatsApp / call CTAs plus an inquiry form.

import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, MessageCircle, Phone, TriangleAlert } from 'lucide-react';
import { apiGet } from '@/lib/client-api';
import type { PublicMotorcycle, PublicProductDetail, SiteContentMap } from '@/lib/types';
import { formatNpr } from '@/lib/format';
import { useApp } from '@/components/providers/AppProvider';
import { SafeImage } from '@/components/SafeImage';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { InquiryForm } from '@/components/website/InquiryForm';

export function ProductDetailPage({ slug, content }: { slug: string; content: SiteContentMap }) {
  const { navigate } = useApp();
  const [data, setData] = useState<PublicProductDetail | null>(null);
  const [bikes, setBikes] = useState<PublicMotorcycle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    setData(null);
    window.scrollTo({ top: 0 });
    (async () => {
      try {
        // Motorcycles are only needed to resolve compatible-model names — a
        // failure there should never take the product page down.
        const [d, m] = await Promise.all([
          apiGet<PublicProductDetail>(`/api/public/products/${slug}`),
          apiGet<{ motorcycles: PublicMotorcycle[] }>('/api/public/motorcycles').catch(
            () => ({ motorcycles: [] as PublicMotorcycle[] }),
          ),
        ]);
        if (!alive) return;
        setData(d);
        setBikes(m.motorcycles ?? []);
        document.title = `${d.product.name} — CFMoto Pokhara`;
      } catch (err) {
        if (!alive) return;
        setError(err instanceof Error ? err.message : 'Failed to load this product.');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [slug, retry]);

  const compatibleNames = useMemo(() => {
    if (!data) return [];
    const bySlug = new Map(bikes.map((b) => [b.slug, `${b.brand} ${b.name}`]));
    return data.product.compatibleWith
      .map((s) => bySlug.get(s))
      .filter((n): n is string => Boolean(n));
  }, [data, bikes]);

  if (loading) return <DetailSkeleton />;

  if (error || !data) {
    return (
      <section className="py-16 md:py-24">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <div className="mx-auto flex max-w-md flex-col items-center rounded-lg border border-line bg-mist p-8 text-center">
            <TriangleAlert className="h-8 w-8 text-warn" aria-hidden />
            <h1 className="mt-3 font-serif text-xl font-semibold text-ink">
              This product is not currently available on the website.
            </h1>
            <p className="mt-1 text-sm text-[#6f7578]">
              It may have been sold out or unpublished. Browse the rest of the range.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Button
                onClick={() => navigate({ page: 'accessories' })}
                className="min-h-11 bg-accent-brand px-5 text-white hover:bg-accent-deep"
              >
                Browse accessories
              </Button>
              <Button variant="outline" onClick={() => setRetry((r) => r + 1)} className="min-h-11">
                Try again
              </Button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const product = data.product;
  const isAccessory = product.kind === 'ACCESSORY';
  const related = data.related.filter((r) => r.slug !== product.slug).slice(0, 4);
  const waText = encodeURIComponent(
    `Hello CFMoto Pokhara, is the ${product.name} (${formatNpr(product.priceNpr)}) in stock?`,
  );

  return (
    <article className="py-10 md:py-14">
      <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-[#6f7578]">
          <button
            type="button"
            onClick={() => navigate({ page: 'home' })}
            className="rounded px-1 py-0.5 transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
          >
            Home
          </button>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          <button
            type="button"
            onClick={() => navigate({ page: isAccessory ? 'accessories' : 'parts' })}
            className="rounded px-1 py-0.5 transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
          >
            {isAccessory ? 'Accessories' : 'Spare Parts'}
          </button>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          <span className="px-1 text-ink" aria-current="page">
            {product.name}
          </span>
        </nav>

        <div className="mt-8 grid gap-10 lg:grid-cols-2">
          {/* Image + SKU */}
          <div>
            <SafeImage
              src={product.image}
              alt={product.name}
              className={cn(
                'aspect-square w-full rounded-lg border border-line object-cover',
                !product.inStock && 'grayscale',
              )}
              loading="eager"
            />
            <p className="mt-3 inline-block rounded bg-mist px-2 py-1 font-mono text-xs text-[#3a4045]">
              SKU {product.sku}
            </p>
          </div>

          {/* Details */}
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.25em] text-accent-brand">
              {product.category}
            </p>
            <h1 className="mt-2 font-serif text-3xl font-bold text-ink md:text-4xl">{product.name}</h1>
            <p className="mt-4 font-mono text-2xl font-semibold text-ink">{formatNpr(product.priceNpr)}</p>
            <div className="mt-3">
              <span
                className={cn(
                  'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium',
                  !product.inStock
                    ? 'bg-black/5 text-[#6f7578]'
                    : product.stockLabel === 'In stock'
                      ? 'bg-[#46875c]/10 text-[#38704c]'
                      : 'bg-[#a18347]/12 text-[#7c6434]',
                )}
              >
                {product.stockLabel}
              </span>
            </div>

            {product.description ? (
              <div className="mt-6 space-y-4">
                {product.description
                  .split('\n\n')
                  .filter((p) => p.trim())
                  .map((p, i) => (
                    <p key={i} className="text-[15px] leading-relaxed text-[#3a4045]">
                      {p}
                    </p>
                  ))}
              </div>
            ) : null}

            {compatibleNames.length > 0 ? (
              <div className="mt-6">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-[#6f7578]">
                  Compatible models
                </h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {compatibleNames.map((n) => (
                    <li
                      key={n}
                      className="rounded-full border border-line bg-mist px-3 py-1 text-xs font-medium text-steel"
                    >
                      {n}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild className="min-h-11 bg-[#46875c] text-white hover:bg-[#38704c]">
                <a
                  href={`https://wa.me/${(content.showroom_whatsapp ?? '').replace(/[^\d]/g, '')}?text=${waText}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp inquiry
                </a>
              </Button>
              <Button asChild variant="outline" className="min-h-11">
                <a href={`tel:${(content.showroom_phone ?? '').replace(/\s+/g, '')}`}>
                  <Phone className="h-4 w-4" aria-hidden /> Call showroom
                </a>
              </Button>
            </div>
          </div>
        </div>

        {/* Related */}
        {related.length > 0 ? (
          <section className="mt-12 md:mt-16">
            <h2 className="font-serif text-2xl font-bold text-ink md:text-3xl">More from this range</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => navigate({ page: 'product-detail', slug: p.slug })}
                  className="group overflow-hidden rounded-lg border border-line bg-white text-left transition duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2"
                >
                  <div className="overflow-hidden">
                    <SafeImage
                      src={p.image}
                      alt={p.name}
                      className={cn(
                        'aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]',
                        !p.inStock && 'grayscale',
                      )}
                    />
                  </div>
                  <div className="p-3">
                    <p className="truncate text-sm font-medium text-ink">{p.name}</p>
                    <p className="mt-0.5 font-mono text-sm text-[#3a4045]">{formatNpr(p.priceNpr)}</p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {/* Inquiry */}
        <section className="mt-12 md:mt-16">
          <div className="max-w-2xl rounded-lg border border-line bg-mist p-6 md:p-8">
            <h2 className="font-serif text-xl font-semibold text-ink">
              Questions about this {isAccessory ? 'accessory' : 'part'}?
            </h2>
            <p className="mt-1 text-sm text-[#6f7578]">
              Leave your number — our team calls back within working hours.
            </p>
            <InquiryForm
              type={isAccessory ? 'ACCESSORY' : 'PART'}
              refSlug={product.slug}
              refLabel={product.name}
              className="mt-5"
            />
          </div>
        </section>
      </div>
    </article>
  );
}

function DetailSkeleton() {
  return (
    <div aria-hidden className="py-10 md:py-14">
      <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
        <Skeleton className="h-5 w-56" />
        <div className="mt-8 grid gap-10 lg:grid-cols-2">
          <Skeleton className="aspect-square w-full rounded-lg" />
          <div className="space-y-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-6 w-28" />
            <div className="space-y-2 pt-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-2/3" />
            </div>
            <div className="flex gap-3 pt-2">
              <Skeleton className="h-11 w-44" />
              <Skeleton className="h-11 w-36" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
