'use client';

// Motorcycle detail page — CFMOTO global-site style presentation:
// a full-viewport hero photo that stays pinned while the content below
// slides up and slowly covers it (no gradient — the photo stays clear),
// then the title block, spec bar and price strip on ink, a light
// overview section (watermark digits, studio shot, colour swatches,
// pill CTAs) and a topographic "technical data" band with the accordion
// spec sheet. Closes with the dark related-models rail and inquiry form.

import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  MessageCircle,
  Phone,
  TriangleAlert,
} from 'lucide-react';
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
import { Reveal } from '@/components/website/Reveal';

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
  const [colorIdx, setColorIdx] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    setDetail(null);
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
  const heroImage = mc.images[0] ?? '';
  const specEntries = KEY_SPEC_LABELS.filter((s) => mc.keySpecs[s.key]);
  const related = detail.related.filter((r) => r.slug !== mc.slug).slice(0, 3);
  const activeColor = mc.colors[Math.min(colorIdx, mc.colors.length - 1)];
  const waText = encodeURIComponent(
    `Hello Himalayan Auto Nexus, I'm interested in the ${name} (${formatNpr(mc.priceNpr)}). Is it available?`,
  );
  const paragraphs = mc.description.split('\n\n').filter((p) => p.trim());
  const overviewParagraphs = paragraphs.slice(0, 2);
  const watermark = mc.name.replace(/[^0-9]/g, '') || mc.name;
  const manualHref = mc.manualUrl?.trim() ?? '';

  return (
    <article className="bg-ink text-white">
      {detail.preview ? (
        <p
          role="note"
          className="border-b border-warn/40 bg-warn/10 px-4 py-3 text-center text-sm font-medium text-[#e0c68b]"
        >
          Preview — this listing is not published yet (staff only).
        </p>
      ) : null}

      {/* ── Hero — pinned photo: stays stationary on scroll while the
          content below slides up and slowly covers it. No gradient —
          the photo stays clear. ───────────────────────────────────────── */}
      <header className="sticky top-0 z-0 h-svh w-full overflow-hidden">
        {heroImage ? (
          <SafeImage
            src={heroImage}
            alt={`${name} — hero`}
            className="kenburns-loop h-full w-full object-cover object-center"
            loading="eager"
          />
        ) : (
          <div className="h-full w-full bg-steel" />
        )}

        {/* Scroll cue — floats on the clear photo and invites the reveal */}
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-24 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 drop-shadow-[0_1px_10px_rgba(0,0,0,0.65)] lg:flex"
        >
          <span className="font-mono text-[10px] tracking-[0.35em] text-white uppercase">
            Scroll
          </span>
          <span className="flex h-9 w-5 items-start justify-center rounded-full border border-white/60 p-1.5">
            <span className="scroll-dot h-2 w-1 rounded-full bg-white" />
          </span>
        </div>
      </header>

      {/* ── Cover layer — slides up over the pinned photo. The name block
          scrolls away with it; only the photo stays stationary. ───────── */}
      <div className="relative z-10 bg-ink">
        {/* Title block */}
        <section aria-label={`${name} title`} className="border-t border-white/10 bg-ink">
          <Reveal className="mx-auto w-full max-w-7xl px-4 pt-14 pb-10 md:px-6 md:pt-20 md:pb-12">
            <p className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.3em] text-white/80 md:text-xs">
              <span className="h-px w-8 bg-accent-brand" aria-hidden />
              {CATEGORY_LABELS[mc.category] ?? mc.category}
            </p>
            <div className="mt-4 flex flex-wrap items-end gap-x-5 gap-y-3">
              <h1 className="font-mono text-5xl leading-[0.9] font-bold tracking-tight break-words uppercase sm:text-6xl md:text-7xl xl:text-8xl">
                {mc.name}
              </h1>
              <span className="mb-1.5 -skew-x-12 bg-accent-brand px-2.5 py-1 font-mono text-[11px] font-bold tracking-[0.25em] text-white md:text-xs">
                MY{mc.year}
              </span>
            </div>
          </Reveal>
        </section>

        {/* Spec bar */}
        {specEntries.length > 0 ? (
          <div className="border-t border-white/10 bg-ink">
            <div className="mx-auto grid w-full max-w-7xl grid-cols-2 gap-px bg-white/10 sm:grid-cols-3 lg:grid-cols-6">
              {specEntries.map((s, i) => (
                <Reveal key={s.key} delay={i * 60} className="bg-ink">
                  <div
                    className="group relative h-full overflow-hidden bg-ink px-4 py-5 transition-colors duration-300 hover:bg-white/[0.06]"
                  >
                    <p className="font-mono text-sm leading-tight font-bold text-white transition-colors duration-300 group-hover:text-accent-brand md:text-base">
                      {mc.keySpecs[s.key]}
                    </p>
                    <p className="mt-1.5 font-mono text-[10px] tracking-[0.25em] text-white/45 uppercase transition-colors duration-300 group-hover:text-white/80">
                      {s.label}
                    </p>
                    <span
                      aria-hidden
                      className="absolute bottom-0 left-0 h-[2px] w-0 bg-accent-brand transition-[width] duration-500 ease-out group-hover:w-full"
                    />
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        ) : null}

      {/* ── Price + availability + CTAs strip ─────────────────────────── */}
      <div className="border-b border-white/10 bg-ink">
        <Reveal className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 md:flex-row md:items-center md:justify-between md:px-6">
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
        </Reveal>
      </div>

      {/* ── Overview — light editorial section with watermark + swatches ─ */}
      <section className="relative overflow-hidden bg-white text-ink" aria-label={`About the ${name}`}>
        {/* Vertical brand edge (decorative) */}
        <div
          aria-hidden
          className="absolute top-1/2 right-5 hidden -translate-y-1/2 items-center gap-3 xl:flex"
        >
          <span className="font-mono text-[11px] font-bold tracking-[0.5em] text-ink/70 [writing-mode:vertical-rl]">
            {mc.brand.toUpperCase()}
          </span>
          <span className="font-mono text-[11px] tracking-[0.5em] text-ink/30 [writing-mode:vertical-rl]">
            MOTORCYCLE
          </span>
        </div>

        <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20">
            {/* Copy */}
            <Reveal>
              <p className="font-mono text-xs tracking-[0.35em] text-ink/45 uppercase">
                {mc.brand} · {mc.year} · {CATEGORY_LABELS[mc.category] ?? mc.category}
              </p>
              <h2 className="mt-3 font-mono text-5xl font-bold tracking-tight uppercase md:text-6xl">
                {mc.name}
              </h2>
              <div className="mt-6 space-y-5">
                {overviewParagraphs.map((p, i) => (
                  <p key={i} className="text-[15px] leading-relaxed text-ink/70">
                    {p}
                  </p>
                ))}
              </div>

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate({ page: 'test-ride', prefillSlug: mc.slug })}
                  className="group inline-flex min-h-12 items-center gap-3 rounded-full bg-ink px-7 text-sm font-semibold text-white transition-colors duration-300 hover:bg-accent-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                >
                  Book a test ride
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1.5"
                    aria-hidden
                  />
                </button>
                {manualHref ? (
                  <a
                    href={manualHref}
                    target="_blank"
                    rel="noreferrer"
                    className="group inline-flex min-h-12 items-center gap-2.5 rounded-full border border-ink/20 px-6 text-sm font-semibold text-ink transition-colors duration-300 hover:border-ink hover:bg-ink hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                  >
                    <BookOpen className="h-4 w-4" aria-hidden />
                    Owner&apos;s manual
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'owners-manual' })}
                    className="group inline-flex min-h-12 items-center gap-2.5 rounded-full border border-ink/20 px-6 text-sm font-semibold text-ink transition-colors duration-300 hover:border-ink hover:bg-ink hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                  >
                    <BookOpen className="h-4 w-4" aria-hidden />
                    Owner&apos;s manual
                  </button>
                )}
              </div>

              <p className="mt-10 text-xs leading-relaxed text-ink/50">
                <span className="font-semibold text-bad">*</span> Specifications may vary to comply
                with local regulations. Confirm final specs, pricing and availability with our team.
              </p>
            </Reveal>

            {/* Visual — watermark digits behind the studio shot */}
            <Reveal delay={120} className="relative">
              <span
                aria-hidden
                className="pointer-events-none absolute -top-10 right-0 z-0 font-mono text-[8rem] leading-none font-bold text-ink/[0.07] select-none md:-top-16 md:text-[13rem]"
              >
                {watermark}
              </span>
              <figure className="group relative z-10 overflow-hidden rounded-xl border border-line bg-cloud shadow-[0_30px_70px_-38px_rgba(26,27,28,0.55)]">
                <SafeImage
                  src={heroImage}
                  alt={`${name} — studio profile`}
                  className="aspect-[4/3] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                  loading="eager"
                />
              </figure>

              {/* Colours */}
              {mc.colors.length > 0 ? (
                <div className="relative z-10 mt-6 flex flex-wrap items-center justify-between gap-4">
                  <p className="font-mono text-sm font-semibold tracking-[0.2em] uppercase">
                    {activeColor ? activeColor.name : 'Colour'}
                  </p>
                  <div className="flex items-center gap-3">
                    {mc.colors.map((c, i) => (
                      <button
                        key={`${c.name}-${i}`}
                        type="button"
                        onClick={() => setColorIdx(i)}
                        aria-label={`Colour ${c.name}`}
                        aria-pressed={i === colorIdx}
                        style={{ backgroundColor: c.hex }}
                        className={cn(
                          'h-9 w-9 rounded-full border border-ink/25 transition duration-300 outline-none hover:scale-110 focus-visible:scale-110 focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2 focus-visible:ring-offset-white',
                          i === colorIdx && 'ring-2 ring-accent-brand ring-offset-2 ring-offset-white',
                        )}
                      />
                    ))}
                  </div>
                </div>
              ) : null}
            </Reveal>
          </div>
        </div>
      </section>

      {/* ── Photo gallery — photos entered/uploaded by staff via the
          dashboard, displayed serially in the order they were added ──── */}
      {mc.images.length > 1 ? (
        <section aria-label="Photo gallery" className="border-t border-white/10 bg-ink">
          <div className="mx-auto w-full max-w-7xl px-4 py-14 md:px-6 md:py-20">
            <Reveal className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-xs tracking-[0.35em] text-white/45 uppercase">
                  Photo gallery
                </p>
                <h2 className="mt-3 font-serif text-2xl font-bold md:text-3xl">
                  Every angle, covered
                </h2>
              </div>
              <p className="font-mono text-xs tracking-[0.25em] text-white/40 uppercase">
                {String(mc.images.length).padStart(2, '0')} photos · shown in order
              </p>
            </Reveal>

            <div className="mt-8 grid gap-6 sm:grid-cols-2">
              {mc.images.map((url, i) => (
                <Reveal
                  key={`${url}-${i}`}
                  delay={(i % 2) * 90}
                  className={cn(i === 0 && 'sm:col-span-2')}
                >
                  <figure className="group relative overflow-hidden rounded-lg border border-white/10 bg-white/[0.03] transition-colors duration-300 hover:border-accent-brand/60">
                    <SafeImage
                      src={url}
                      alt={`${name} — photo ${i + 1}`}
                      className={cn(
                        'w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]',
                        i === 0 ? 'aspect-[16/9]' : 'aspect-[16/10]',
                      )}
                    />
                    <figcaption className="absolute left-4 top-4 flex h-8 min-w-8 items-center justify-center bg-ink/75 px-2 font-mono text-xs font-bold tracking-[0.2em] text-white/90 backdrop-blur-sm transition-colors duration-300 group-hover:bg-accent-brand group-hover:text-white">
                      {String(i + 1).padStart(2, '0')}
                    </figcaption>
                    <span
                      aria-hidden
                      className="absolute bottom-0 left-0 h-[2px] w-0 bg-accent-brand transition-[width] duration-500 ease-out group-hover:w-full"
                    />
                  </figure>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ── Technical data — topographic band + accordion + highlights ── */}
      {Object.keys(mc.fullSpecs).length > 0 ? (
        <section className="topo-band text-ink" aria-label="Full specifications">
          <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-24">
            <Reveal className="mx-auto max-w-3xl text-center">
              <p className="font-mono text-xs tracking-[0.35em] text-ink/50 uppercase">
                Technical data
              </p>
              <h2 className="mt-3 font-serif text-3xl font-bold md:text-4xl">
                Everything, on record
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-ink/60">
                Manufacturer data for the {mc.year} {name}. Open a section for the full sheet — and
                ask us anything; we know these machines inside out.
              </p>
            </Reveal>

            <Reveal delay={100} className="mx-auto mt-10 max-w-4xl rounded-xl border border-ink/10 bg-white/70 p-4 shadow-sm backdrop-blur-sm md:p-6">
              <Accordion type="multiple" defaultValue={[Object.keys(mc.fullSpecs)[0]]} className="w-full">
                {Object.entries(mc.fullSpecs).map(([section, rows]) => (
                  <AccordionItem key={section} value={section} className="border-ink/10">
                    <AccordionTrigger className="rounded-md px-2 py-4 font-mono text-sm font-semibold tracking-[0.2em] uppercase transition-colors duration-200 hover:bg-ink/5 hover:text-accent-deep hover:no-underline [&>svg]:text-accent-deep">
                      {section}
                    </AccordionTrigger>
                    <AccordionContent className="pb-6">
                      <dl>
                        {Object.entries(rows).map(([k, v]) => (
                          <div
                            key={k}
                            className="flex items-baseline justify-between gap-6 border-b border-ink/10 py-2.5 last:border-b-0"
                          >
                            <dt className="text-sm text-ink/55">{k}</dt>
                            <dd className="text-right font-mono text-sm text-ink/90">{v}</dd>
                          </div>
                        ))}
                      </dl>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </Reveal>

            {/* Highlight strip */}
            {specEntries.length > 0 ? (
              <Reveal delay={150} className="mx-auto mt-12 grid max-w-4xl gap-px overflow-hidden rounded-lg border border-ink/10 bg-ink/10 sm:grid-cols-3">
                {specEntries.slice(0, 3).map((s) => (
                  <div
                    key={s.key}
                    className="group relative overflow-hidden bg-white/85 px-6 py-6 text-center transition-colors duration-300 hover:bg-white"
                  >
                    <p className="font-mono text-base leading-tight font-bold text-ink transition-colors duration-300 group-hover:text-accent-deep md:text-lg">
                      {mc.keySpecs[s.key]}
                    </p>
                    <p className="mt-1.5 font-mono text-[10px] tracking-[0.25em] text-ink/50 uppercase">
                      {s.label}
                    </p>
                    <span
                      aria-hidden
                      className="absolute bottom-0 left-0 h-[2px] w-0 bg-accent-brand transition-[width] duration-500 ease-out group-hover:w-full"
                    />
                  </div>
                ))}
              </Reveal>
            ) : null}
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
              {related.map((r, i) => (
                <Reveal key={r.id} delay={i * 90} className="h-full">
                  <DarkModelCard
                    mc={r}
                    onOpen={(s) => navigate({ page: 'motorcycle-detail', slug: s })}
                  />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ── Inquiry ───────────────────────────────────────────────────── */}
      <section className="border-t border-white/10">
        <div className="mx-auto w-full max-w-7xl px-4 py-14 md:px-6 md:py-20">
          <Reveal className="max-w-2xl rounded-lg bg-mist p-6 text-ink md:p-8">
            <h2 className="font-serif text-xl font-semibold">Interested in this bike?</h2>
            <p className="mt-1 text-sm text-[#6f7578]">
              Leave your number — our team calls back within working hours.
            </p>
            <InquiryForm type="MOTORCYCLE" refSlug={mc.slug} refLabel={name} className="mt-5" />
          </Reveal>
        </div>
      </section>
      </div>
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
      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-lg border border-white/10 bg-white/[0.03] transition duration-200 hover:-translate-y-0.5 hover:border-accent-brand/60 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
    >
      <div className="overflow-hidden">
        <SafeImage
          src={mc.images[0]}
          alt={`${label} — ${category}`}
          className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-[10px] tracking-[0.25em] text-white/45 uppercase">
          {category} · {mc.year}
        </p>
        <h3 className="font-mono text-base font-bold tracking-tight text-white uppercase">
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
      <div className="h-svh w-full bg-white/5" />
      <div className="mx-auto w-full max-w-7xl px-4 pt-14 md:px-6">
        <Skeleton className="h-4 w-40 bg-white/10" />
        <Skeleton className="mt-5 h-14 w-72 max-w-full bg-white/10 md:h-20" />
      </div>
      <div className="mx-auto mt-10 grid w-full max-w-7xl grid-cols-2 gap-px bg-white/10 sm:grid-cols-3 lg:grid-cols-6">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-24 rounded-none bg-white/10" />
        ))}
      </div>
      <div className="mx-auto w-full max-w-7xl px-4 py-10 md:px-6">
        <div className="flex flex-wrap items-center gap-4">
          <Skeleton className="h-9 w-48 bg-white/10" />
          <Skeleton className="h-11 w-44 bg-white/10" />
        </div>
      </div>
    </div>
  );
}
