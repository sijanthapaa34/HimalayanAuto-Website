'use client';

// Motorcycle detail page — KTM-style dark presentation: full-bleed hero with
// the model name overlaid, a big-number spec strip, overview, colours,
// accordion specifications, related models and an inquiry form.

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, MessageCircle, Phone, TriangleAlert } from 'lucide-react';
import { apiGet } from '@/lib/client-api';
import type { PublicMotorcycle, PublicMotorcycleDetail, SiteContentMap } from '@/lib/types';
import { CATEGORY_LABELS } from '@/lib/public-status';
import type { AvailabilityKey } from '@/lib/public-status';
import { formatNpr } from '@/lib/format';
import { useApp } from '@/components/providers/AppProvider';
import { SafeImage } from '@/components/SafeImage';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { cn } from '@/lib/utils';
import { InquiryForm } from '@/components/website/InquiryForm';

const KEY_SPEC_LABELS: { key: string; label: string }[] = [
  { key: 'engine', label: 'Engine' },
  { key: 'power', label: 'Power' },
  { key: 'torque', label: 'Torque' },
  { key: 'weight', label: 'Kerb weight' },
  { key: 'fuelCapacity', label: 'Fuel capacity' },
  { key: 'seatHeight', label: 'Seat height' },
];

/** Availability badge with bright-on-dark tones (local to this page). */
function DarkAvailabilityBadge({ availability, label }: { availability: AvailabilityKey; label: string }) {
  const tone: Record<AvailabilityKey, string> = {
    AVAILABLE: 'bg-[#46875c]/25 text-[#8fd6ac] [&_.dot]:bg-[#8fd6ac]',
    LIMITED: 'bg-[#a18347]/25 text-[#e0c68b] [&_.dot]:bg-[#e0c68b]',
    RESERVED: 'bg-[#466a8e]/30 text-[#a9c2dd] [&_.dot]:bg-[#a9c2dd]',
    SOLD: 'bg-[#92453e]/30 text-[#e5a9a3] [&_.dot]:bg-[#e5a9a3]',
    CONTACT: 'bg-white/10 text-white/75 [&_.dot]:bg-white/75',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap',
        tone[availability],
      )}
    >
      <span className="dot mr-1.5 inline-block h-1.5 w-1.5 rounded-full" aria-hidden />
      {label}
    </span>
  );
}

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
        document.title = m.seoTitle || `${m.brand} ${m.name} — Himalayan Auto Nexus`;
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
      <section className="bg-ink py-20 text-white">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <div className="mx-auto flex max-w-md flex-col items-center rounded-lg border border-white/15 bg-white/5 p-8 text-center">
            <TriangleAlert className="h-8 w-8 text-warn" aria-hidden />
            <h1 className="mt-3 font-serif text-xl font-semibold">
              This model is not currently available on the website.
            </h1>
            <p className="mt-1 text-sm text-white/60">
              It may have been sold or unpublished. Browse the rest of the lineup — new stock arrives
              regularly.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Button
                onClick={() => navigate({ page: 'motorcycles' })}
                className="min-h-11 bg-accent-brand px-5 text-white hover:bg-accent-deep"
              >
                Browse all models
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

  const mc = detail.motorcycle;
  const name = `${mc.brand} ${mc.name}`;
  const images = mc.images.length > 0 ? mc.images : [''];
  const safeIdx = Math.min(imgIdx, images.length - 1);
  const currentImage = images[safeIdx] ?? '';
  const specEntries = KEY_SPEC_LABELS.filter((s) => mc.keySpecs[s.key]);
  const related = detail.related.filter((r) => r.slug !== mc.slug).slice(0, 3);
  const activeColor = mc.colors[Math.min(colorIdx, mc.colors.length - 1)];
  const waText = encodeURIComponent(
    `Hello Himalayan Auto Nexus, I'm interested in the ${name} (${formatNpr(mc.priceNpr)}). Is it available?`,
  );
  const paragraphs = mc.description.split('\n\n').filter((p) => p.trim());

  const stepImage = (dir: 1 | -1) =>
    setImgIdx((i) => (images.length > 0 ? (i + dir + images.length) % images.length : 0));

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
            onClick={() => navigate({ page: 'motorcycles' })}
            className="rounded px-1 py-0.5 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
          >
            Models
          </button>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          <span className="px-1 text-white" aria-current="page">
            {name}
          </span>
        </nav>
      </div>

      {detail.preview ? (
        <p
          role="note"
          className="border-b border-warn/40 bg-warn/10 px-4 py-3 text-center text-sm font-medium text-[#e0c68b]"
        >
          Preview — this listing is not published yet (staff only).
        </p>
      ) : null}

      {/* ── Hero ──────────────────────────────────────────────────────── */}
      <header className="relative">
        <div className="relative h-[62vh] min-h-[440px] w-full overflow-hidden md:h-[72vh]">
          <SafeImage
            key={currentImage || 'empty'}
            src={currentImage}
            alt={`${name} — photo ${safeIdx + 1} of ${images.length}`}
            className="h-full w-full object-cover"
            loading="eager"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-ink/5" aria-hidden />

          {/* Gallery controls */}
          {images.length > 1 ? (
            <>
              <button
                type="button"
                onClick={() => stepImage(-1)}
                aria-label="Previous photo"
                className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-ink/50 text-white backdrop-blur transition hover:border-accent-brand hover:text-accent-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand md:left-6"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => stepImage(1)}
                aria-label="Next photo"
                className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-ink/50 text-white backdrop-blur transition hover:border-accent-brand hover:text-accent-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand md:right-6"
              >
                <ChevronRight className="h-5 w-5" aria-hidden />
              </button>
              <p className="absolute right-4 top-4 rounded-full bg-ink/60 px-3 py-1 font-mono text-xs text-white/80 backdrop-blur">
                {safeIdx + 1} / {images.length}
              </p>
            </>
          ) : null}

          {/* Title block */}
          <div className="absolute inset-x-0 bottom-0">
            <div className="mx-auto w-full max-w-7xl px-4 pb-8 md:px-6 md:pb-12">
              <p className="border-l-2 border-accent-brand pl-3 font-mono text-[11px] uppercase tracking-[0.3em] text-white/85 md:text-xs">
                {mc.year} · {CATEGORY_LABELS[mc.category] ?? mc.category}
              </p>
              <h1 className="mt-3 font-mono text-4xl font-bold uppercase leading-[0.95] tracking-tight break-words sm:text-5xl md:text-6xl xl:text-7xl">
                {name}
              </h1>
            </div>
          </div>
        </div>

        {/* Price + availability + CTAs strip */}
        <div className="border-b border-white/10 bg-ink">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 md:flex-row md:items-center md:justify-between md:px-6">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <p className="font-mono text-2xl font-semibold text-white md:text-3xl">
                {formatNpr(mc.priceNpr)}
              </p>
              <span className="text-xs text-white/50">Ex-showroom Pokhara · incl. VAT</span>
              <DarkAvailabilityBadge availability={mc.availability} label={mc.availabilityLabel} />
            </div>
            <div className="flex flex-wrap gap-3">
              <Button
                onClick={() => navigate({ page: 'test-ride', prefillSlug: mc.slug })}
                className="min-h-11 rounded-none bg-accent-brand px-8 font-mono text-xs font-bold uppercase tracking-[0.2em] text-white hover:bg-accent-deep"
              >
                Book a test ride
              </Button>
              <Button
                asChild
                variant="outline"
                className="min-h-11 rounded-none border-white/25 bg-transparent font-mono text-xs font-bold uppercase tracking-[0.2em] text-white hover:bg-white/10 hover:text-white"
              >
                <a
                  href={`https://wa.me/${(content.showroom_whatsapp ?? '').replace(/[^\d]/g, '')}?text=${waText}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
                </a>
              </Button>
              <Button
                asChild
                variant="outline"
                className="min-h-11 rounded-none border-white/25 bg-transparent font-mono text-xs font-bold uppercase tracking-[0.2em] text-white hover:bg-white/10 hover:text-white"
              >
                <a href={`tel:${(content.showroom_phone ?? '').replace(/\s+/g, '')}`}>
                  <Phone className="h-4 w-4" aria-hidden /> Call
                </a>
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* ── Key specs — big number strip ──────────────────────────────── */}
      {specEntries.length > 0 ? (
        <section aria-label="Key specifications" className="border-b border-white/10">
          <div className="mx-auto w-full max-w-7xl px-0 md:px-6">
            <div
              className="grid grid-cols-2 gap-px bg-white/10 sm:grid-cols-3 lg:grid-cols-6"
            >
              {specEntries.map((s) => (
                <div key={s.key} className="bg-ink px-5 py-6">
                  <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-white/45">
                    {s.label}
                  </p>
                  <p className="mt-2 font-mono text-sm font-semibold leading-snug text-white md:text-[15px]">
                    {mc.keySpecs[s.key]}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ── Overview ──────────────────────────────────────────────────── */}
      {paragraphs.length > 0 ? (
        <section className="mx-auto w-full max-w-7xl px-4 py-14 md:px-6 md:py-20">
          <div className="grid gap-8 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-16">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.3em] text-accent-brand">
                Overview
              </p>
              <h2 className="mt-3 font-serif text-3xl font-bold leading-tight md:text-4xl">
                Get to know the {name}
              </h2>
            </div>
            <div className="space-y-5">
              {paragraphs.map((p, i) => (
                <p key={i} className="text-[15px] leading-relaxed text-white/70">
                  {p}
                </p>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ── Colours ───────────────────────────────────────────────────── */}
      {mc.colors.length > 0 ? (
        <section
          aria-label="Colours"
          className="mx-auto w-full max-w-7xl border-t border-white/10 px-4 py-10 md:px-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.3em] text-white/45">Colours</p>
              {activeColor ? (
                <p className="mt-2 font-mono text-lg font-semibold uppercase text-white">
                  {activeColor.name}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {mc.colors.map((c, i) => (
                <button
                  key={`${c.name}-${i}`}
                  type="button"
                  onClick={() => setColorIdx(i)}
                  aria-label={`Colour ${c.name}`}
                  aria-pressed={i === colorIdx}
                  style={{ backgroundColor: c.hex }}
                  className={cn(
                    'h-9 w-9 rounded-full border border-white/25 transition outline-none focus-visible:ring-2 focus-visible:ring-accent-brand',
                    i === colorIdx && 'ring-2 ring-accent-brand ring-offset-2 ring-offset-ink',
                  )}
                />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ── Full specifications (accordion) ───────────────────────────── */}
      {Object.keys(mc.fullSpecs).length > 0 ? (
        <section className="mx-auto w-full max-w-7xl border-t border-white/10 px-4 py-14 md:px-6 md:py-20">
          <div className="grid gap-8 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-16">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.3em] text-accent-brand">
                Technical data
              </p>
              <h2 className="mt-3 font-serif text-3xl font-bold leading-tight md:text-4xl">
                Full specifications
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-white/55">
                Manufacturer data for the {mc.year} {name}. Speak to our team about any detail —
                we know these bikes inside out.
              </p>
            </div>
            <Accordion
              type="multiple"
              defaultValue={[Object.keys(mc.fullSpecs)[0]]}
              className="w-full"
            >
              {Object.entries(mc.fullSpecs).map(([section, rows], gi) => (
                <AccordionItem key={section} value={section} className="border-white/10">
                  <AccordionTrigger
                    className={cn(
                      'rounded-md px-0 py-5 font-mono text-sm font-semibold uppercase tracking-[0.2em] text-white hover:no-underline [&>svg]:text-accent-brand',
                      gi === 0 && 'border-t border-white/10',
                    )}
                  >
                    {section}
                  </AccordionTrigger>
                  <AccordionContent className="pb-6">
                    <dl>
                      {Object.entries(rows).map(([k, v]) => (
                        <div
                          key={k}
                          className="flex items-baseline justify-between gap-6 border-b border-white/10 py-2.5 last:border-b-0"
                        >
                          <dt className="text-sm text-white/55">{k}</dt>
                          <dd className="text-right font-mono text-sm text-white/90">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>
      ) : null}

      {/* ── Related models ────────────────────────────────────────────── */}
      {related.length > 0 ? (
        <section
          aria-label="You may also like"
          className="border-t border-white/10 bg-white/[0.02]"
        >
          <div className="mx-auto w-full max-w-7xl px-4 py-14 md:px-6 md:py-20">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="font-serif text-2xl font-bold md:text-3xl">You may also like</h2>
              <Button
                onClick={() => navigate({ page: 'motorcycles' })}
                variant="outline"
                className="min-h-11 rounded-none border-white/25 bg-transparent font-mono text-xs font-bold uppercase tracking-[0.2em] text-white hover:bg-white/10 hover:text-white"
              >
                View all models
              </Button>
            </div>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((r) => (
                <DarkModelCard
                  key={r.id}
                  mc={r}
                  onOpen={(s) => navigate({ page: 'motorcycle-detail', slug: s })}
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
            <h2 className="font-serif text-xl font-semibold">Interested in this bike?</h2>
            <p className="mt-1 text-sm text-[#6f7578]">
              Leave your number — our team calls back within working hours.
            </p>
            <InquiryForm type="MOTORCYCLE" refSlug={mc.slug} refLabel={name} className="mt-5" />
          </div>
        </div>
      </section>
    </article>
  );
}

/** Dark card for the "you may also like" rail. */
function DarkModelCard({ mc, onOpen }: { mc: PublicMotorcycle; onOpen: (slug: string) => void }) {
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
      className="group flex cursor-pointer flex-col overflow-hidden rounded-lg border border-white/10 bg-white/[0.03] transition duration-200 hover:-translate-y-0.5 hover:border-accent-brand/60 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
    >
      <div className="overflow-hidden">
        <SafeImage
          src={mc.images[0]}
          alt={`${label} — ${category}`}
          className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-[10px] uppercase tracking-[0.25em] text-white/45">
          {category} · {mc.year}
        </p>
        <h3 className="font-mono text-base font-bold uppercase tracking-tight text-white">
          {label.toUpperCase()}
        </h3>
        <p className="font-mono text-sm font-semibold text-white/90">
          {formatNpr(mc.priceNpr)}
          <span className="ml-1.5 font-sans text-xs font-normal text-white/45">ex-showroom</span>
        </p>
        <div className="mt-auto pt-2">
          <DarkAvailabilityBadge availability={mc.availability} label={mc.availabilityLabel} />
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
      <div className="h-[62vh] min-h-[440px] w-full bg-white/10" />
      <div className="mx-auto w-full max-w-7xl px-4 py-8 md:px-6">
        <div className="flex flex-wrap items-center gap-4">
          <Skeleton className="h-9 w-48 bg-white/10" />
          <Skeleton className="h-11 w-44 bg-white/10" />
        </div>
        <div className="mt-8 grid grid-cols-2 gap-px bg-white/10 sm:grid-cols-3 lg:grid-cols-6">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-24 rounded-none bg-white/10" />
          ))}
        </div>
      </div>
    </div>
  );
}
