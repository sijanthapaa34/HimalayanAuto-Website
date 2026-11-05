'use client';

// Product (accessory / spare part) detail page — KTM-style dark presentation
// matching the motorcycle pages: the product shown large on dark, a price +
// stock strip with CTAs, a facts hairline strip, compatible models, related
// products and an inquiry form.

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

/** Stock badge with bright-on-dark tones (matches the bike detail pages). */
function DarkStockBadge({ label, inStock }: { label: string; inStock: boolean }) {
  const tone = !inStock
    ? 'bg-white/10 text-white/75 [&_.dot]:bg-white/75'
    : label === 'In stock'
      ? 'bg-[#46875c]/25 text-[#8fd6ac] [&_.dot]:bg-[#8fd6ac]'
      : 'bg-[#a18347]/25 text-[#e0c68b] [&_.dot]:bg-[#e0c68b]';
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap',
        tone,
      )}
    >
      <span className="dot mr-1.5 inline-block h-1.5 w-1.5 rounded-full" aria-hidden />
      {label}
    </span>
  );
}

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
        document.title = `${d.product.name} — Himalayan Auto Nexus`;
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
      <section className="bg-ink py-20 text-white">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <div className="mx-auto flex max-w-md flex-col items-center rounded-lg border border-white/15 bg-white/5 p-8 text-center">
            <TriangleAlert className="h-8 w-8 text-warn" aria-hidden />
            <h1 className="mt-3 font-serif text-xl font-semibold">
              This product is not currently available on the website.
            </h1>
            <p className="mt-1 text-sm text-white/60">
              It may have been sold out or unpublished. Browse the rest of the range.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Button
                onClick={() => navigate({ page: 'accessories' })}
                className="min-h-11 bg-accent-brand px-5 text-white hover:bg-accent-deep"
              >
                Browse accessories
              </Button>
              <Button
                variant="outline"
                onClick={() => setRetry((r) => r + 1)}
                className="min-h-11 border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white"
              >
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
  const kindLabel = isAccessory ? 'Accessory' : 'Spare part';
  const listPage = isAccessory ? ('accessories' as const) : ('parts' as const);
  const related = data.related.filter((r) => r.slug !== product.slug).slice(0, 4);
  const paragraphs = product.description.split('\n\n').filter((p) => p.trim());
  const waText = encodeURIComponent(
    `Hello Himalayan Auto Nexus, is the ${product.name} (${formatNpr(product.priceNpr)}) in stock?`,
  );

  const facts: { label: string; value: string }[] = [
    { label: 'SKU', value: product.sku },
    { label: 'Category', value: product.category },
    { label: 'Availability', value: product.stockLabel },
  ];
  if (compatibleNames.length > 0) {
    facts.push({
      label: 'Fits models',
      value: `${compatibleNames.length} model${compatibleNames.length === 1 ? '' : 's'}`,
    });
  }

  return (
    <article className="bg-ink text-white">
      {/* Breadcrumb */}
      <div className="border-b border-white/10">
        <nav
          aria-label="Breadcrumb"
          className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-1 px-4 py-4 text-sm text-white/55 md:px-6"
        >
          <button
            type="button"
            onClick={() => navigate({ page: 'home' })}
            className="rounded px-1 py-0.5 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
          >
            Home
          </button>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          <button
            type="button"
            onClick={() => navigate({ page: listPage })}
            className="rounded px-1 py-0.5 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
          >
            {isAccessory ? 'Accessories' : 'Spare Parts'}
          </button>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          <span className="px-1 text-white" aria-current="page">
            {product.name}
          </span>
        </nav>
      </div>

      {/* ── Hero — product on dark + buy box ──────────────────────────── */}
      <header className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-12 md:px-6 md:py-16 lg:grid-cols-2 lg:gap-14">
        <div className="flex flex-col">
          <div className="relative overflow-hidden rounded-lg border border-white/10 bg-white/[0.03]">
            <SafeImage
              src={product.image}
              alt={product.name}
              className={cn(
                'aspect-square w-full object-cover',
                !product.inStock && 'opacity-80 grayscale',
              )}
              loading="eager"
            />
          </div>
          <p className="mt-4 inline-flex w-fit rounded-full border border-white/15 px-3 py-1 font-mono text-xs tracking-[0.2em] text-white/60">
            SKU · {product.sku}
          </p>
        </div>

        <div>
          <p className="border-l-2 border-accent-brand pl-3 font-mono text-[11px] uppercase tracking-[0.3em] text-white/85 md:text-xs">
            {kindLabel} · {product.category}
          </p>
          <h1 className="mt-3 font-mono text-3xl font-bold uppercase leading-[0.95] tracking-tight break-words sm:text-4xl xl:text-5xl">
            {product.name}
          </h1>

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
            <p className="font-mono text-2xl font-semibold text-white md:text-3xl">
              {formatNpr(product.priceNpr)}
            </p>
            <span className="text-xs text-white/50">Incl. VAT · fitted at Buddha Chowk</span>
            <DarkStockBadge label={product.stockLabel} inStock={product.inStock} />
          </div>

          {paragraphs.length > 0 ? (
            <div className="mt-6 space-y-4">
              {paragraphs.map((p, i) => (
                <p key={i} className="text-[15px] leading-relaxed text-white/70">
                  {p}
                </p>
              ))}
            </div>
          ) : null}

          <div className="mt-8 flex flex-wrap gap-3">
            <Button
              asChild
              className="min-h-11 rounded-none bg-accent-brand px-8 font-mono text-xs font-bold uppercase tracking-[0.2em] text-white hover:bg-accent-deep"
            >
              <a
                href={`https://wa.me/${(content.showroom_whatsapp ?? '').replace(/[^\d]/g, '')}?text=${waText}`}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp inquiry
              </a>
            </Button>
            <Button
              asChild
              variant="outline"
              className="min-h-11 rounded-none border-white/25 bg-transparent font-mono text-xs font-bold uppercase tracking-[0.2em] text-white hover:bg-white/10 hover:text-white"
            >
              <a href={`tel:${(content.showroom_phone ?? '').replace(/\s+/g, '')}`}>
                <Phone className="h-4 w-4" aria-hidden /> Call showroom
              </a>
            </Button>
          </div>
        </div>
      </header>

      {/* ── Facts hairline strip ──────────────────────────────────────── */}
      <section aria-label="Product facts" className="border-y border-white/10">
        <div className="mx-auto w-full max-w-7xl md:px-6">
          <div className={cn('grid gap-px bg-white/10 sm:grid-cols-3', compatibleNames.length > 0 && 'sm:grid-cols-4')}>
            {facts.map((f) => (
              <div key={f.label} className="bg-ink px-5 py-6">
                <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-white/45">
                  {f.label}
                </p>
                <p className="mt-2 font-mono text-sm font-semibold leading-snug text-white md:text-[15px]">
                  {f.value}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Compatible models ─────────────────────────────────────────── */}
      {compatibleNames.length > 0 ? (
        <section
          aria-label="Compatible models"
          className="mx-auto w-full max-w-7xl px-4 py-10 md:px-6"
        >
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-white/45">
            Fits these models
          </p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {compatibleNames.map((n) => (
              <li
                key={n}
                className="rounded-full border border-white/20 px-3 py-1.5 font-mono text-xs uppercase tracking-[0.14em] text-white/80"
              >
                {n}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* ── Related products ──────────────────────────────────────────── */}
      {related.length > 0 ? (
        <section
          aria-label="You may also like"
          className="border-t border-white/10 bg-white/[0.02]"
        >
          <div className="mx-auto w-full max-w-7xl px-4 py-14 md:px-6 md:py-20">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="font-serif text-2xl font-bold md:text-3xl">You may also like</h2>
              <Button
                onClick={() => navigate({ page: listPage })}
                variant="outline"
                className="min-h-11 rounded-none border-white/25 bg-transparent font-mono text-xs font-bold uppercase tracking-[0.2em] text-white hover:bg-white/10 hover:text-white"
              >
                View all {isAccessory ? 'accessories' : 'parts'}
              </Button>
            </div>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((p) => (
                <DarkProductCard
                  key={p.id}
                  product={p}
                  onOpen={(s) => navigate({ page: 'product-detail', slug: s })}
                />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ── Inquiry ───────────────────────────────────────────────────── */}
      <section className="border-t border-white/10">
        <div className="mx-auto w-full max-w-7xl px-4 py-14 md:px-6 md:py-20">
          <div className="max-w-2xl rounded-lg bg-mist p-6 text-ink md:p-8">
            <h2 className="font-serif text-xl font-semibold">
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
        </div>
      </section>
    </article>
  );
}

/** Dark card for the "you may also like" rail. */
function DarkProductCard({
  product,
  onOpen,
}: {
  product: PublicProductDetail['related'][number];
  onOpen: (slug: string) => void;
}) {
  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`View details for ${product.name}`}
      onClick={() => onOpen(product.slug)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(product.slug);
        }
      }}
      className="group flex cursor-pointer flex-col overflow-hidden rounded-lg border border-white/10 bg-white/[0.03] transition duration-200 hover:-translate-y-0.5 hover:border-accent-brand/60 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
    >
      <div className="overflow-hidden">
        <SafeImage
          src={product.image}
          alt={product.name}
          className={cn(
            'aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]',
            !product.inStock && 'opacity-80 grayscale',
          )}
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-[10px] uppercase tracking-[0.25em] text-white/45">{product.category}</p>
        <h3 className="font-mono text-sm font-bold uppercase leading-snug tracking-tight text-white">
          {product.name}
        </h3>
        <p className="font-mono text-sm font-semibold text-white/90">{formatNpr(product.priceNpr)}</p>
        <div className="mt-auto pt-2">
          <DarkStockBadge label={product.stockLabel} inStock={product.inStock} />
        </div>
      </div>
    </article>
  );
}

function DetailSkeleton() {
  return (
    <div aria-hidden className="bg-ink text-white">
      <div className="mx-auto w-full max-w-7xl px-4 py-4 md:px-6">
        <Skeleton className="h-5 w-56 bg-white/10" />
      </div>
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-12 md:px-6 md:py-16 lg:grid-cols-2">
        <Skeleton className="aspect-square w-full rounded-lg bg-white/10" />
        <div className="space-y-4">
          <Skeleton className="h-4 w-40 bg-white/10" />
          <Skeleton className="h-12 w-3/4 bg-white/10" />
          <Skeleton className="h-9 w-48 bg-white/10" />
          <div className="space-y-2 pt-2">
            <Skeleton className="h-4 w-full bg-white/10" />
            <Skeleton className="h-4 w-5/6 bg-white/10" />
            <Skeleton className="h-4 w-2/3 bg-white/10" />
          </div>
          <div className="flex gap-3 pt-2">
            <Skeleton className="h-11 w-44 bg-white/10" />
            <Skeleton className="h-11 w-36 bg-white/10" />
          </div>
        </div>
      </div>
    </div>
  );
}
