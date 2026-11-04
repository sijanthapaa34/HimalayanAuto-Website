'use client';

// Motorcycle detail page: gallery, pricing & availability, key specs, colours,
// description, full specifications, related bikes and an inquiry form.

import { useEffect, useState } from 'react';
import { ChevronRight, MessageCircle, Phone, TriangleAlert } from 'lucide-react';
import { apiGet } from '@/lib/client-api';
import type { PublicMotorcycleDetail, SiteContentMap } from '@/lib/types';
import { CATEGORY_LABELS } from '@/lib/public-status';
import { formatNpr } from '@/lib/format';
import { useApp } from '@/components/providers/AppProvider';
import { AvailabilityBadge } from '@/components/status-badges';
import { SafeImage } from '@/components/SafeImage';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { MotorcycleCard } from '@/components/website/MotorcycleCard';
import { InquiryForm } from '@/components/website/InquiryForm';

const KEY_SPEC_LABELS: { key: string; label: string }[] = [
  { key: 'engine', label: 'Engine' },
  { key: 'power', label: 'Power' },
  { key: 'torque', label: 'Torque' },
  { key: 'weight', label: 'Kerb weight' },
  { key: 'fuelCapacity', label: 'Fuel capacity' },
  { key: 'seatHeight', label: 'Seat height' },
];

export function MotorcycleDetailPage({ slug, content }: { slug: string; content: SiteContentMap }) {
  const { navigate } = useApp();
  const [detail, setDetail] = useState<PublicMotorcycleDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [imgIdx, setImgIdx] = useState(0);
  const [colorIdx, setColorIdx] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    setDetail(null);
    setImgIdx(0);
    setColorIdx(0);
    window.scrollTo({ top: 0 });
    (async () => {
      try {
        const d = await apiGet<PublicMotorcycleDetail>(`/api/public/motorcycles/${slug}`);
        if (!alive) return;
        setDetail(d);
        const m = d.motorcycle;
        document.title = m.seoTitle || `${m.brand} ${m.name} — CFMoto Pokhara`;
      } catch (err) {
        if (!alive) return;
        setError(err instanceof Error ? err.message : 'Failed to load this motorcycle.');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [slug, retry]);

  if (loading) return <DetailSkeleton />;

  if (error || !detail) {
    return (
      <section className="py-16 md:py-24">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <div className="mx-auto flex max-w-md flex-col items-center rounded-lg border border-line bg-mist p-8 text-center">
            <TriangleAlert className="h-8 w-8 text-warn" aria-hidden />
            <h1 className="mt-3 font-serif text-xl font-semibold text-ink">
              This motorcycle is not currently available on the website.
            </h1>
            <p className="mt-1 text-sm text-[#6f7578]">
              It may have been sold or unpublished. Browse the rest of the showroom — new stock arrives
              regularly.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Button
                onClick={() => navigate({ page: 'motorcycles' })}
                className="min-h-11 bg-accent-brand px-5 text-white hover:bg-accent-deep"
              >
                Browse all motorcycles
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

  const mc = detail.motorcycle;
  const name = `${mc.brand} ${mc.name}`;
  const images = mc.images.length > 0 ? mc.images : [''];
  const currentImage = images[Math.min(imgIdx, images.length - 1)] ?? '';
  const specEntries = KEY_SPEC_LABELS.filter((s) => mc.keySpecs[s.key]);
  const related = detail.related.filter((r) => r.slug !== mc.slug).slice(0, 3);
  const waText = encodeURIComponent(
    `Hello CFMoto Pokhara, I'm interested in the ${name} (${formatNpr(mc.priceNpr)}). Is it available?`,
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
            onClick={() => navigate({ page: 'motorcycles' })}
            className="rounded px-1 py-0.5 transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
          >
            Motorcycles
          </button>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          <span className="px-1 text-ink" aria-current="page">
            {name}
          </span>
        </nav>

        {detail.preview ? (
          <p
            role="note"
            className="mt-6 rounded-lg border border-warn/40 bg-warn/10 px-4 py-3 text-sm font-medium text-[#7c6434]"
          >
            Preview — this listing is not published yet (staff only).
          </p>
        ) : null}

        <div className="mt-8 grid gap-10 lg:grid-cols-2">
          {/* Gallery */}
          <div>
            <SafeImage
              key={currentImage || 'empty'}
              src={currentImage}
              alt={`${name} — photo ${imgIdx + 1} of ${images.length}`}
              className="aspect-[4/3] w-full rounded-lg border border-line object-cover"
              loading="eager"
            />
            {images.length > 1 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {images.map((src, i) => (
                  <button
                    key={`${src}-${i}`}
                    type="button"
                    onClick={() => setImgIdx(i)}
                    aria-label={`Show photo ${i + 1}`}
                    aria-pressed={i === imgIdx}
                    className={cn(
                      'overflow-hidden rounded-md border-2 outline-none transition focus-visible:ring-2 focus-visible:ring-accent-brand',
                      i === imgIdx ? 'border-accent-brand' : 'border-transparent hover:border-line',
                    )}
                  >
                    <SafeImage src={src} alt="" className="h-16 w-24 object-cover" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Key details */}
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.25em] text-accent-brand">
              {CATEGORY_LABELS[mc.category] ?? mc.category}
            </p>
            <h1 className="mt-2 font-serif text-3xl font-bold text-ink md:text-4xl">{name}</h1>

            <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="font-mono text-2xl font-semibold text-ink">{formatNpr(mc.priceNpr)}</p>
              <span className="text-xs text-[#6f7578]">Ex-showroom Pokhara · incl. VAT</span>
            </div>
            <div className="mt-3">
              <AvailabilityBadge availability={mc.availability} label={mc.availabilityLabel} />
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                onClick={() => navigate({ page: 'test-ride', prefillSlug: mc.slug })}
                className="min-h-11 bg-accent-brand px-5 text-white hover:bg-accent-deep"
              >
                Book a test ride
              </Button>
              <Button asChild className="min-h-11 bg-[#46875c] text-white hover:bg-[#38704c]">
                <a href={`https://wa.me/${(content.showroom_whatsapp ?? '').replace(/[^\d]/g, '')}?text=${waText}`} target="_blank" rel="noreferrer">
                  <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp us
                </a>
              </Button>
              <Button asChild variant="outline" className="min-h-11">
                <a href={`tel:${(content.showroom_phone ?? '').replace(/\s+/g, '')}`}>
                  <Phone className="h-4 w-4" aria-hidden /> Call showroom
                </a>
              </Button>
            </div>

            {specEntries.length > 0 ? (
              <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {specEntries.map((s) => (
                  <div key={s.key} className="rounded-lg bg-mist p-3">
                    <p className="text-xs uppercase text-[#6f7578]">{s.label}</p>
                    <p className="mt-1 font-mono text-sm font-medium text-ink">{mc.keySpecs[s.key]}</p>
                  </div>
                ))}
              </div>
            ) : null}

            {mc.colors.length > 0 ? (
              <div className="mt-8">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-[#6f7578]">Colours</h2>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {mc.colors.map((c, i) => (
                    <button
                      key={`${c.name}-${i}`}
                      type="button"
                      onClick={() => setColorIdx(i)}
                      aria-label={`Colour ${c.name}`}
                      aria-pressed={i === colorIdx}
                      style={{ backgroundColor: c.hex }}
                      className={cn(
                        'h-8 w-8 rounded-full border-2 border-line transition outline-none focus-visible:ring-2 focus-visible:ring-accent-brand',
                        i === colorIdx && 'ring-2 ring-accent-brand ring-offset-2',
                      )}
                    />
                  ))}
                </div>
                {mc.colors[Math.min(colorIdx, mc.colors.length - 1)] ? (
                  <p className="mt-2 text-sm text-[#3a4045]">
                    {mc.colors[Math.min(colorIdx, mc.colors.length - 1)].name}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {/* Description */}
        {mc.description ? (
          <section className="mt-12 max-w-3xl md:mt-16">
            <h2 className="font-serif text-xl font-semibold text-ink">Overview</h2>
            <div className="mt-3 space-y-4">
              {mc.description
                .split('\n\n')
                .filter((p) => p.trim())
                .map((p, i) => (
                  <p key={i} className="text-[15px] leading-relaxed text-[#3a4045]">
                    {p}
                  </p>
                ))}
            </div>
          </section>
        ) : null}

        {/* Full specifications */}
        {Object.keys(mc.fullSpecs).length > 0 ? (
          <section className="mt-12 max-w-3xl md:mt-16">
            <h2 className="font-serif text-xl font-semibold text-ink">Full specifications</h2>
            <div className="mt-4 space-y-6 rounded-lg border border-line p-5 md:p-6">
              {Object.entries(mc.fullSpecs).map(([section, rows]) => (
                <div key={section}>
                  <h3 className="font-semibold text-ink">{section}</h3>
                  <dl className="mt-2">
                    {Object.entries(rows).map(([k, v]) => (
                      <div
                        key={k}
                        className="flex items-baseline justify-between gap-6 border-b border-line/60 py-2 last:border-b-0"
                      >
                        <dt className="text-sm text-[#6f7578]">{k}</dt>
                        <dd className="text-right font-mono text-sm text-ink">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* Related */}
        {related.length > 0 ? (
          <section className="mt-12 md:mt-16">
            <h2 className="font-serif text-2xl font-bold text-ink md:text-3xl">You may also like</h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((r) => (
                <MotorcycleCard
                  key={r.id}
                  mc={r}
                  onOpen={(s) => navigate({ page: 'motorcycle-detail', slug: s })}
                />
              ))}
            </div>
          </section>
        ) : null}

        {/* Inquiry */}
        <section className="mt-12 md:mt-16">
          <div className="max-w-2xl rounded-lg border border-line bg-mist p-6 md:p-8">
            <h2 className="font-serif text-xl font-semibold text-ink">Interested in this bike?</h2>
            <p className="mt-1 text-sm text-[#6f7578]">
              Leave your number — our team calls back within working hours.
            </p>
            <InquiryForm
              type="MOTORCYCLE"
              refSlug={mc.slug}
              refLabel={name}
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
          <Skeleton className="aspect-[4/3] w-full rounded-lg" />
          <div className="space-y-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-8 w-44" />
            <Skeleton className="h-6 w-44" />
            <div className="flex gap-3 pt-2">
              <Skeleton className="h-11 w-40" />
              <Skeleton className="h-11 w-36" />
              <Skeleton className="h-11 w-32" />
            </div>
            <div className="grid grid-cols-3 gap-3 pt-4">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-16 rounded-lg" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
