'use client';

// Motorcycle LISTING DETAIL page — premium automotive product presentation on
// the soft-sky theme: a clean two-column product header (photo gallery beside
// the product information column), then airy white / pale-blue chapters.
//
// Data source (the contract, see src/lib/backend/types.ts):
// - websiteService.motorcycleDetail(id) → PublicMotorcycleDetail: one staff-
//   published listing with the full editorial content curated in the staff
//   Website Management module (hero image, tagline, overview, design gallery,
//   engine specs, features, lifestyle photos, colours, tech specs).
// - websiteService.motorcycles() → sibling listings of the same model for the
//   "On the floor today" availability rows, and related listings for the rail.
//
// Structure: breadcrumb → two-column product header (gallery with thumbnail
// rail + information column: brand/model year, subtle availability indicator,
// prominent name, tagline, variant selector, prominent price with discount
// info only when genuinely applicable, booking/enquiry actions and a quiet
// phone line) → chapter rail with scroll-spy on the left edge, overview
// chapter with CTA strip, staff content chapters (design / engine / features /
// lifestyle / colours / specifications), sibling unit rows, inquiry chapter
// (shared InquiryForm) and a related-listings rail.

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  MessagesSquare,
  Phone,
  SearchX,
  TriangleAlert,
} from 'lucide-react';
import { websiteService } from '@/lib/backend/services';
import { ApiError, assetUrl } from '@/lib/backend/client';
import type {
  PublicMotorcycleCard,
  PublicMotorcycleDetail,
  WebsiteColorOption,
  WebsiteFeatureItem,
  WebsiteGroupedSpecRow,
} from '@/lib/backend/types';
import { formatNpr } from '@/lib/format';
import { SHOWROOM } from '@/lib/site-identity';
import { useApp } from '@/components/providers/AppProvider';
import { SafeImage } from '@/components/SafeImage';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { InquiryForm } from '@/components/website/InquiryForm';
import { Reveal } from '@/components/website/Reveal';
import { MotorcycleListingCard } from '@/components/website/MotorcycleCard';

type LoadState = 'loading' | 'ready' | 'error' | 'not-found';

interface Chapter {
  id: string;
  label: string;
}

function chaptersFor(d: PublicMotorcycleDetail): Chapter[] {
  const chapters: Chapter[] = [{ id: 'hero', label: 'Top' }];
  if (d.overview || d.description) chapters.push({ id: 'overview', label: 'Overview' });
  if (d.designGallery.length > 0) chapters.push({ id: 'design', label: 'Design' });
  if (d.engineSpecs.length > 0) chapters.push({ id: 'engine', label: 'Engine' });
  if (d.features.length > 0) chapters.push({ id: 'features', label: 'Features' });
  if (d.lifestyleImages.length > 0) chapters.push({ id: 'lifestyle', label: 'Lifestyle' });
  if (d.colors.length > 0) chapters.push({ id: 'colors', label: 'Colours' });
  if (d.techSpecs.length > 0) chapters.push({ id: 'specs', label: 'Specs' });
  chapters.push({ id: 'units', label: 'Availability' });
  return chapters;
}

function swatchFor(color: WebsiteColorOption): string {
  return color.hex && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color.hex) ? color.hex : '#97A5AE';
}

function availabilityPill(availability: string, dark = false): { label: string; tone: string } {
  return availability === 'RESERVED'
    ? { label: 'Reserved', tone: dark ? 'bg-amber-400/15 text-amber-300' : 'bg-amber-400/20 text-amber-700' }
    : { label: 'Available now', tone: dark ? 'bg-emerald-400/15 text-emerald-300' : 'bg-emerald-400/20 text-emerald-700' };
}

function ChapterRail({ brand, chapters, active }: { brand: string; chapters: Chapter[]; active: string }) {
  return (
    <nav
      aria-label="Page chapters"
      className="pointer-events-none fixed left-3 top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-4 mix-blend-difference xl:flex"
    >
      <span className="font-mono text-[9px] font-bold tracking-[0.4em] text-white/60 [writing-mode:vertical-rl]">
        {brand}
      </span>
      <span aria-hidden className="mx-auto h-8 w-px bg-white/30" />
      <ul className="pointer-events-auto flex flex-col gap-3">
        {chapters.map((c) => (
          <li key={c.id}>
            <a
              href={`#mc-${c.id}`}
              aria-current={active === c.id ? 'true' : undefined}
              className={cn(
                'group flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.25em] transition-colors',
                active === c.id ? 'font-bold text-white' : 'text-white/60 hover:text-white/85',
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'h-px transition-all duration-300',
                  active === c.id ? 'w-5 bg-white' : 'w-3 bg-white/40 group-hover:w-5',
                )}
              />
              {c.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function MotorcycleDetailPage({ slug }: { slug: string }) {
  const { navigate } = useApp();
  const [status, setStatus] = useState<LoadState>('loading');
  const [detail, setDetail] = useState<PublicMotorcycleDetail | null>(null);
  const [allListings, setAllListings] = useState<PublicMotorcycleCard[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [activeImg, setActiveImg] = useState(0);
  const [activeChapter, setActiveChapter] = useState('hero');

  // Parallel fetch: this listing + the full published list (siblings + related).
  useEffect(() => {
    let alive = true;
    (async () => {
      setStatus('loading');
      setDetail(null);
      setAllListings([]);
      setSelectedUnitId(null);
      setActiveImg(0);
      setActiveChapter('hero');
      window.scrollTo({ top: 0 });
      try {
        const [d, listings] = await Promise.all([
          websiteService.motorcycleDetail(slug),
          websiteService.motorcycles(),
        ]);
        if (!alive) return;
        setDetail(d);
        setAllListings(Array.isArray(listings) ? listings : []);
        document.title = `${d.model ?? 'Motorcycle'} — ${SHOWROOM.name}`;
        setStatus('ready');
      } catch (err) {
        if (!alive) return;
        if (err instanceof ApiError && err.status === 404) {
          setStatus('not-found');
        } else {
          setLoadError(err instanceof Error ? err.message : 'Failed to load this motorcycle.');
          setStatus('error');
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [slug, retry]);

  const chapters = useMemo(() => (detail ? chaptersFor(detail) : []), [detail]);

  // Scroll-spy: active chapter = last one whose top rose above the spy line.
  useEffect(() => {
    if (status !== 'ready' || !detail) return;
    let frame = 0;
    const check = () => {
      frame = 0;
      const line = window.innerHeight * 0.42;
      let current = chapters[0]?.id ?? 'hero';
      for (const chapter of chapters) {
        const el = document.getElementById(`mc-${chapter.id}`);
        if (el && el.getBoundingClientRect().top <= line) current = chapter.id;
      }
      setActiveChapter((prev) => (prev === current ? prev : current));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    check();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [status, detail, chapters]);

  const scrollToInquiry = (unitId?: string) => {
    if (unitId) setSelectedUnitId(unitId);
    document.getElementById('inquiry')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // ── States: loading / not found / error ────────────────────────────────
  if (status === 'loading') return <DetailSkeleton />;

  if (status === 'not-found') {
    return (
      <section className="bg-page py-24 text-ink">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <div className="mx-auto flex max-w-md flex-col items-center rounded-lg border border-line bg-white p-8 text-center shadow-sm">
            <SearchX className="h-8 w-8 text-ink/65" aria-hidden />
            <h1 className="mt-3 font-serif text-2xl font-semibold">Listing not found</h1>
            <p className="mt-2 text-sm text-ink/60">
              No listing lives at this address. It may have been unpublished by the showroom.
            </p>
            <Button
              onClick={() => navigate({ page: 'motorcycles' })}
              className="mt-6 min-h-11 bg-accent-brand px-6 text-ink hover:bg-accent-deep"
            >
              Back to the lineup
            </Button>
          </div>
        </div>
      </section>
    );
  }

  if (status === 'error' || !detail) {
    return (
      <section className="bg-page py-24 text-ink">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <div className="mx-auto flex max-w-md flex-col items-center rounded-lg border border-line bg-white p-8 text-center shadow-sm">
            <TriangleAlert className="h-8 w-8 text-warn" aria-hidden />
            <h1 className="mt-3 font-serif text-xl font-semibold">We couldn&apos;t load this motorcycle.</h1>
            <p className="mt-1 text-sm text-ink/60">{loadError ?? 'Please try again.'}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Button
                onClick={() => setRetry((r) => r + 1)}
                className="min-h-11 bg-accent-brand px-5 text-ink hover:bg-accent-deep"
              >
                Try again
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate({ page: 'motorcycles' })}
                className="min-h-11 border-line bg-transparent text-ink hover:bg-accent-wash hover:text-ink"
              >
                Back to the lineup
              </Button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // ── Ready: derive everything from the staff-curated listing ────────────
  const name = detail.model ?? 'CFMoto motorcycle';
  const available = detail.availability === 'AVAILABLE';

  // Header gallery: the staff hero photo first, then the listing photos.
  const galleryImages = Array.from(
    new Set([detail.heroImage, ...detail.images].filter((src): src is string => Boolean(src))),
  );

  // Pricing straight from backend numbers. A discount line only appears when
  // the original price is genuinely higher than the selling price, and the
  // percentage is computed from those two prices — never hardcoded.
  const sellingPriceLine = detail.price !== null ? formatNpr(detail.price) : null;
  const discount =
    detail.price !== null && detail.basePrice !== null && detail.basePrice > detail.price
      ? {
          original: formatNpr(detail.basePrice),
          percent: Math.round(((detail.basePrice - detail.price) / detail.basePrice) * 100),
        }
      : null;

  // Variants: every published listing of this model is a real variant record
  // (its own variant/colour/price/photos). The current listing leads; picking
  // another opens its listing page so all product information updates.
  const variantListings = [
    detail,
    ...allListings.filter(
      (l) => l.id !== detail.id && l.brand === detail.brand && l.model === detail.model,
    ),
  ];
  const baseCounts = new Map<string, number>();
  for (const v of variantListings) {
    const base = v.variant ?? v.color ?? v.model ?? 'Standard';
    baseCounts.set(base, (baseCounts.get(base) ?? 0) + 1);
  }
  const variantChips = variantListings.map((v) => {
    const base = v.variant ?? v.color ?? v.model ?? 'Standard';
    const ambiguous = (baseCounts.get(base) ?? 0) > 1;
    return {
      id: v.id,
      availability: v.availability,
      label: ambiguous ? [v.variant, v.color].filter(Boolean).join(' · ') || base : base,
    };
  });

  const gallery = detail.designGallery.length > 0 ? detail.designGallery : detail.images.slice(1);
  const paragraphs = (detail.overview ?? detail.description ?? '')
    .split('\n\n')
    .map((p) => p.trim())
    .filter(Boolean);
  const lead = paragraphs[0] ?? null;
  const rest = paragraphs.slice(1);

  // Siblings: other published listings of the same model.
  const siblings = allListings
    .filter((l) => l.id !== detail.id && l.brand === detail.brand && l.model === detail.model)
    .slice(0, 4);
  const related = allListings
    .filter((l) => l.id !== detail.id && !(l.brand === detail.brand && l.model === detail.model))
    .slice(0, 3);

  return (
    <article className="bg-page text-ink">
      <ChapterRail brand={(detail.brand ?? 'CFMOTO').toUpperCase()} chapters={chapters} active={activeChapter} />

      {/* ── Product header — gallery beside the information column ──────── */}
      <section
        id="mc-hero"
        aria-label={`${name} product overview`}
        className="scroll-mt-16 border-b border-line bg-white"
      >
        <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-14 md:px-6 md:pt-10 md:pb-20">
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="font-mono text-[10px] tracking-[0.25em] text-ink/55 uppercase md:text-[11px]"
          >
            <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <li>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'home' })}
                  className="transition-colors hover:text-accent-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
                >
                  Home
                </button>
              </li>
              <li aria-hidden>/</li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'motorcycles' })}
                  className="transition-colors hover:text-accent-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
                >
                  Motorcycles
                </button>
              </li>
              <li aria-hidden>/</li>
              <li aria-current="page" className="font-bold text-ink">
                {name}
              </li>
            </ol>
          </nav>

          <div className="mt-6 grid grid-cols-1 items-start gap-8 md:mt-8 lg:grid-cols-12 lg:gap-12">
            {/* Gallery — hero photo, listing photos, thumbnail rail */}
            <Reveal className="min-w-0 lg:col-span-7">
              <div className="overflow-hidden rounded-xl border border-line bg-mist shadow-sm">
                {galleryImages.length === 0 ? (
                  <div className="flex aspect-[4/3] w-full items-center justify-center bg-gradient-to-br from-[#3A4550] via-[#2B343C] to-[#1F262C]">
                    <span className="scale-110 opacity-30 md:scale-125" aria-hidden>
                      <BrandMarkWatermark />
                    </span>
                  </div>
                ) : (
                  <SafeImage
                    key={galleryImages[Math.min(activeImg, galleryImages.length - 1)]}
                    src={assetUrl(galleryImages[Math.min(activeImg, galleryImages.length - 1)])}
                    alt={`${name} — photo ${Math.min(activeImg, galleryImages.length - 1) + 1}`}
                    className="aspect-[4/3] w-full object-cover"
                    loading="eager"
                  />
                )}
              </div>
              {galleryImages.length > 1 ? (
                <div
                  role="group"
                  aria-label={`${name} photos`}
                  className="mt-4 flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {galleryImages.map((img, i) => (
                    <button
                      key={img}
                      type="button"
                      onClick={() => setActiveImg(i)}
                      aria-label={`Show photo ${i + 1} of ${name}`}
                      aria-current={i === activeImg ? 'true' : undefined}
                      className={cn(
                        'h-20 w-28 shrink-0 overflow-hidden rounded-lg border-2 transition duration-200 outline-none focus-visible:ring-2 focus-visible:ring-accent-brand',
                        i === activeImg
                          ? 'border-accent-strong opacity-100 shadow-sm'
                          : 'border-line opacity-65 hover:opacity-100',
                      )}
                    >
                      <SafeImage src={assetUrl(img)} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              ) : null}
            </Reveal>

            {/* Information column — identity → variant → price → actions */}
            <Reveal delay={100} className="min-w-0 lg:col-span-5">
              <p className="flex items-center gap-3 font-mono text-[11px] tracking-[0.3em] text-ink/65 uppercase md:text-xs">
                <span aria-hidden className="h-px w-8 bg-accent-brand" />
                {[detail.brand ?? 'CFMoto', detail.year ? `MY${detail.year}` : null]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {/* Subtle availability — quiet dot + text, no badge */}
              <p className="mt-4 flex items-center gap-2 text-xs font-medium tracking-wide text-ink/60">
                <span
                  aria-hidden
                  className={cn('h-1.5 w-1.5 rounded-full', available ? 'bg-ok' : 'bg-warn')}
                />
                {available ? 'Available now' : 'Reserved'}
              </p>

              <h1 className="mt-3 font-serif text-5xl leading-[0.95] font-bold tracking-tight break-words text-ink md:text-6xl">
                {name}
              </h1>
              {detail.tagline ? (
                <p className="mt-3 max-w-md font-serif text-lg italic leading-relaxed text-ink/70 md:text-xl">
                  &ldquo;{detail.tagline}&rdquo;
                </p>
              ) : null}

              {/* Variant — the selected unit, switchable when siblings exist */}
              <div className="mt-6">
                {variantChips.length > 1 ? (
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.25em] text-ink/55 uppercase">
                      Variant
                    </p>
                    <div
                      role="radiogroup"
                      aria-label={`${name} variants`}
                      className="mt-2.5 flex flex-wrap gap-2"
                    >
                      {variantChips.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          role="radio"
                          aria-checked={v.id === detail.id}
                          onClick={() => {
                            if (v.id !== detail.id) navigate({ page: 'motorcycle-detail', slug: v.id });
                          }}
                          className={cn(
                            'inline-flex min-h-9 items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-accent-brand',
                            v.id === detail.id
                              ? 'border-ink bg-ink text-white'
                              : 'border-line bg-white text-ink/75 hover:border-accent-strong hover:text-ink',
                          )}
                        >
                          <span
                            aria-hidden
                            className={cn(
                              'h-1.5 w-1.5 rounded-full',
                              v.availability === 'AVAILABLE' ? 'bg-ok' : 'bg-warn',
                            )}
                          />
                          {v.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : detail.variant || detail.color ? (
                  <p className="flex flex-wrap items-baseline gap-x-2 font-mono text-xs tracking-[0.2em] text-ink/65 uppercase">
                    <span>Variant — {detail.variant ?? detail.color}</span>
                    {detail.color && detail.color !== detail.variant ? (
                      <span>· {detail.color}</span>
                    ) : null}
                  </p>
                ) : null}
              </div>

              {/* Price — prominent; discount only when genuinely applicable */}
              <div className="mt-8 border-t border-line pt-6">
                {sellingPriceLine ? (
                  <p className="font-mono text-3xl font-bold tracking-tight text-ink md:text-4xl">
                    {sellingPriceLine}
                  </p>
                ) : (
                  <p className="font-mono text-2xl font-semibold text-ink/70">Price on request</p>
                )}
                {discount ? (
                  <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="text-sm text-ink/55 line-through">{discount.original}</span>
                    <span className="font-mono text-[11px] font-bold tracking-[0.15em] text-accent-strong uppercase">
                      Save {discount.percent}%
                    </span>
                  </div>
                ) : null}
              </div>

              {/* Actions — primary booking, secondary enquiry, quiet phone line */}
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Button
                  onClick={() => navigate({ page: 'test-ride', prefillUnitId: detail.id })}
                  className="min-h-12 w-full bg-accent-brand px-7 text-ink hover:bg-accent-deep sm:w-auto"
                >
                  <CalendarClock className="h-4 w-4" aria-hidden />
                  Book a test ride
                </Button>
                <Button
                  onClick={() => scrollToInquiry()}
                  variant="outline"
                  className="min-h-12 w-full border-ink/25 bg-transparent px-6 text-ink hover:border-ink hover:bg-ink hover:text-white sm:w-auto"
                >
                  <MessagesSquare className="h-4 w-4" aria-hidden />
                  Enquire now
                </Button>
              </div>
              <p className="mt-4 text-sm text-ink/60">
                Prefer to talk it through?{' '}
                <a
                  href={SHOWROOM.phoneHref}
                  className="font-semibold text-ink underline decoration-line underline-offset-4 transition-colors hover:text-accent-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
                >
                  Call {SHOWROOM.phone}
                </a>
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ── Content chapters ──────────────────────────────────────────────── */}
      <div>

        {/* ── Chapter · Overview — serif lead + CTA strip ─────────────────── */}
        {lead || rest.length > 0 ? (
          <section id="mc-overview" aria-label="Overview" className="scroll-mt-16 bg-page text-ink">
            <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-24">
              <Reveal className="max-w-3xl">
                <p className="flex items-center gap-3 font-mono text-xs tracking-[0.35em] text-ink/65 uppercase">
                  <span className="h-px w-8 bg-accent-brand" aria-hidden />
                  Overview
                </p>
                {lead ? (
                  <p className="mt-6 font-serif text-2xl leading-snug font-medium text-ink md:text-[1.75rem]">
                    {lead}
                  </p>
                ) : null}
                {rest.length > 0 ? (
                  <div className="mt-6 space-y-4">
                    {rest.map((p, i) => (
                      <p key={i} className="text-[15px] leading-relaxed text-ink/70">
                        {p}
                      </p>
                    ))}
                  </div>
                ) : null}
                {detail.highlights.length > 0 ? (
                  <ul className="mt-8 grid gap-2.5 sm:grid-cols-2">
                    {detail.highlights.map((h, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm text-ink/80">
                        <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent-brand" />
                        {h}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </Reveal>

              <Reveal
                delay={120}
                className="mt-10 flex flex-wrap items-center gap-3 border-t border-ink/10 pt-8"
              >
                <button
                  type="button"
                  onClick={() => navigate({ page: 'test-ride', prefillUnitId: detail.id })}
                  className="group inline-flex min-h-12 items-center gap-3 rounded-full bg-ink px-7 text-sm font-semibold text-white transition-colors duration-300 hover:bg-accent-brand hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                >
                  Book a test ride
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1.5"
                    aria-hidden
                  />
                </button>
                <a
                  href={SHOWROOM.phoneHref}
                  className="group inline-flex min-h-12 items-center gap-2.5 rounded-full border border-ink/20 px-6 text-sm font-semibold text-ink transition-colors duration-300 hover:border-ink hover:bg-ink hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                >
                  <Phone className="h-4 w-4" aria-hidden />
                  Call the showroom
                </a>
                <button
                  type="button"
                  onClick={() => scrollToInquiry()}
                  className="group inline-flex min-h-12 items-center gap-2.5 rounded-full border border-ink/20 px-6 text-sm font-semibold text-ink transition-colors duration-300 hover:border-ink hover:bg-ink hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                >
                  <MessagesSquare className="h-4 w-4" aria-hidden />
                  Ask a question
                </button>
              </Reveal>
            </div>
          </section>
        ) : null}

        {/* ── Chapter · Design & styling gallery ──────────────────────────── */}
        {gallery.length > 0 ? (
          <section id="mc-design" aria-label="Design and styling" className="scroll-mt-16 border-t border-line bg-white">
            <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-24">
              <Reveal>
                <p className="flex items-center gap-3 font-mono text-xs tracking-[0.35em] text-ink/65 uppercase">
                  <span className="h-px w-8 bg-accent-brand" aria-hidden />
                  Design &amp; styling
                </p>
                <h2 className="mt-3 font-serif text-3xl font-bold tracking-tight md:text-5xl">
                  Every angle, considered.
                </h2>
              </Reveal>
              <div className="mt-10 grid gap-4 md:grid-cols-2">
                {gallery.map((img, i) => (
                  <Reveal key={`${img}-${i}`} delay={Math.min(i, 4) * 70} className={cn(i === 0 && 'md:col-span-2')}>
                    <div className="group overflow-hidden rounded-xl border border-line shadow-sm">
                      <SafeImage
                        src={assetUrl(img)}
                        alt={`${name} — design photo ${i + 1}`}
                        className={cn(
                          'w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]',
                          i === 0 ? 'aspect-[16/10] md:aspect-[21/10]' : 'aspect-[4/3]',
                        )}
                      />
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {/* ── Chapter · Engine & performance ──────────────────────────────── */}
        {detail.engineSpecs.length > 0 ? (
          <section id="mc-engine" aria-label="Engine and performance" className="scroll-mt-16 border-t border-line bg-mist">
            <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-24">
              <Reveal>
                <p className="flex items-center gap-3 font-mono text-xs tracking-[0.35em] text-ink/65 uppercase">
                  <span className="h-px w-8 bg-accent-brand" aria-hidden />
                  Engine &amp; performance
                </p>
                <h2 className="mt-3 font-serif text-3xl font-bold tracking-tight md:text-5xl">
                  Numbers that matter.
                </h2>
              </Reveal>
              <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {detail.engineSpecs.map((row, i) => (
                  <Reveal key={`${row.label}-${i}`} delay={Math.min(i, 5) * 60}>
                    <div className="group h-full rounded-xl border border-line bg-white p-6 shadow-sm transition-colors duration-300 hover:border-accent-brand">
                      <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-ink/65">
                        {row.label}
                      </p>
                      <p className="mt-3 font-mono text-2xl font-bold text-ink transition-colors group-hover:text-accent-strong">
                        {row.value}
                      </p>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {/* ── Chapter · Features & technology ─────────────────────────────── */}
        {detail.features.length > 0 ? (
          <section id="mc-features" aria-label="Features and technology" className="scroll-mt-16 bg-page text-ink">
            <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-24">
              <Reveal className="max-w-2xl">
                <p className="flex items-center gap-3 font-mono text-xs tracking-[0.35em] text-ink/65 uppercase">
                  <span className="h-px w-8 bg-accent-brand" aria-hidden />
                  Features &amp; technology
                </p>
                <h2 className="mt-3 font-serif text-3xl font-bold tracking-tight md:text-5xl">
                  Built around the rider.
                </h2>
              </Reveal>
              <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {detail.features.map((f, i) => (
                  <Reveal key={`${f.title}-${i}`} delay={Math.min(i, 5) * 70}>
                    <div className="h-full rounded-xl border border-line bg-mist p-6">
                      <h3 className="font-mono text-sm font-bold uppercase tracking-[0.15em] text-ink">
                        {f.title}
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-ink/70">{f.description}</p>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {/* ── Chapter · Lifestyle gallery ─────────────────────────────────── */}
        {detail.lifestyleImages.length > 0 ? (
          <section id="mc-lifestyle" aria-label="Lifestyle photography" className="scroll-mt-16 border-t border-line bg-white">
            <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-24">
              <Reveal>
                <p className="flex items-center gap-3 font-mono text-xs tracking-[0.35em] text-ink/65 uppercase">
                  <span className="h-px w-8 bg-accent-brand" aria-hidden />
                  Lifestyle
                </p>
                <h2 className="mt-3 font-serif text-3xl font-bold tracking-tight md:text-5xl">
                  Made for the long road.
                </h2>
              </Reveal>
              <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {detail.lifestyleImages.map((img, i) => (
                  <Reveal key={`${img}-${i}`} delay={Math.min(i, 5) * 70}>
                    <div className="overflow-hidden rounded-xl border border-line shadow-sm">
                      <SafeImage
                        src={assetUrl(img)}
                        alt={`${name} — lifestyle photo ${i + 1}`}
                        className="aspect-[4/3] w-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                      />
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {/* ── Chapter · Colours ───────────────────────────────────────────── */}
        {detail.colors.length > 0 ? (
          <section id="mc-colors" aria-label="Colours" className="scroll-mt-16 border-t border-line bg-mist">
            <div className="mx-auto w-full max-w-7xl px-4 py-14 md:px-6 md:py-20">
              <Reveal className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="flex items-center gap-3 font-mono text-xs tracking-[0.35em] text-ink/65 uppercase">
                    <span className="h-px w-8 bg-accent-brand" aria-hidden />
                    Colours
                  </p>
                  <h2 className="mt-3 font-serif text-2xl font-bold tracking-tight md:text-4xl">
                    Pick your shade.
                  </h2>
                </div>
                <p className="font-mono text-xs tracking-[0.25em] text-ink/65 uppercase">
                  {detail.colors.length} option{detail.colors.length === 1 ? '' : 's'}
                </p>
              </Reveal>
              <div className="mt-8 flex flex-wrap gap-5">
                {detail.colors.map((c, i) => (
                  <Reveal key={`${c.name}-${i}`} delay={i * 60}>
                    <div className="flex items-center gap-3 rounded-full border border-line bg-white py-2 pl-3 pr-5 shadow-sm">
                      <span
                        aria-hidden
                        style={{ backgroundColor: swatchFor(c) }}
                        className="inline-block h-7 w-7 rounded-full border border-ink/15 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.15)]"
                      />
                      <span className="font-mono text-sm text-ink/80">{c.name}</span>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {/* ── Chapter · Full specifications (grouped rows) ────────────────── */}
        {detail.techSpecs.length > 0 ? (
          <section id="mc-specs" aria-label="Technical specifications" className="scroll-mt-16 bg-page text-ink">
            <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-24">
              <Reveal className="max-w-2xl">
                <p className="flex items-center gap-3 font-mono text-xs tracking-[0.35em] text-ink/65 uppercase">
                  <span className="h-px w-8 bg-accent-brand" aria-hidden />
                  Specifications
                </p>
                <h2 className="mt-3 font-serif text-3xl font-bold tracking-tight md:text-5xl">
                  The fine print, front and centre.
                </h2>
              </Reveal>
              <div className="mt-10 space-y-5">
                {specGroups(detail.techSpecs).map(([group, rows]) => (
                  <Reveal key={group}>
                    <div className="rounded-xl border border-line bg-white p-6 shadow-sm md:p-8">
                      <h3 className="font-mono text-sm font-bold uppercase tracking-[0.2em] text-accent-strong">
                        {group}
                      </h3>
                      <dl className="mt-4 grid gap-x-10 sm:grid-cols-2">
                        {rows.map((row, i) => (
                          <div
                            key={`${row.label}-${i}`}
                            className="flex flex-col gap-1 border-b border-line/70 py-3 last:border-0"
                          >
                            <dt className="font-mono text-[11px] uppercase tracking-[0.15em] text-ink/65">
                              {row.label}
                            </dt>
                            <dd className="text-sm font-medium text-ink">{row.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {/* ── Chapter · Availability — sibling listings of the same model ─── */}
        <section id="mc-units" aria-label="Availability" className="scroll-mt-16 border-t border-line bg-white">
          <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-24">
            <Reveal className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-xl">
                <p className="flex items-center gap-3 font-mono text-xs tracking-[0.35em] text-ink/65 uppercase">
                  <span className="h-px w-8 bg-accent-brand" aria-hidden />
                  Availability
                </p>
                <h2 className="mt-3 font-serif text-3xl font-bold tracking-tight md:text-5xl">
                  On the floor today
                </h2>
              </div>
              <p className="font-mono text-xs tracking-[0.25em] text-ink/65 uppercase">
                Live stock · Buddha Chowk
              </p>
            </Reveal>

            {siblings.length === 0 ? (
              <Reveal delay={100} className="mt-10">
                <div className="flex flex-col items-start gap-4 rounded-xl border border-line bg-mist p-6 md:flex-row md:items-center md:justify-between md:p-8">
                  <div>
                    <p className="font-serif text-xl font-semibold text-ink">
                      This is the only listed unit of this model right now.
                    </p>
                    <p className="mt-1 text-sm text-ink/60">
                      New stock arrives regularly — call us and we&apos;ll tell you what&apos;s coming next.
                    </p>
                  </div>
                  <a
                    href={SHOWROOM.phoneHref}
                    className="inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-md border border-line bg-white px-5 font-mono text-xs font-bold tracking-[0.2em] text-ink uppercase transition-colors hover:border-accent-strong hover:bg-accent-wash"
                  >
                    <Phone className="h-4 w-4" aria-hidden />
                    {SHOWROOM.phone}
                  </a>
                </div>
              </Reveal>
            ) : (
              <div className="mt-10 space-y-4">
                {siblings.map((unit, i) => (
                  <Reveal key={unit.id} delay={Math.min(i, 4) * 70}>
                    <SiblingRow
                      unit={unit}
                      onBook={() => navigate({ page: 'test-ride', prefillUnitId: unit.id })}
                      onOpen={() => navigate({ page: 'motorcycle-detail', slug: unit.id })}
                    />
                  </Reveal>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ── Chapter · Inquiry — shared form, pre-selects the chosen unit ── */}
        <section id="inquiry" aria-label="Enquire" className="scroll-mt-16 border-t border-line bg-mist">
          <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-24">
            <Reveal className="max-w-2xl">
              <p className="flex items-center gap-3 font-mono text-xs tracking-[0.35em] text-ink/65 uppercase">
                <span className="h-px w-8 bg-accent-brand" aria-hidden />
                Enquiries
              </p>
              <div className="mt-6 rounded-xl border border-line bg-white p-6 shadow-sm text-ink md:p-8">
                <InquiryForm
                  subjectType="PRICE_QUOTE"
                  motorcycleId={selectedUnitId ?? detail.id}
                  heading={`Enquire about ${name}`}
                  blurb="Leave your number — our sales team calls back within working hours."
                  tone="light"
                />
              </div>
            </Reveal>
          </div>
        </section>

        {/* ── Chapter · Related — other listings from the live list ───────── */}
        {related.length > 0 ? (
          <section
            id="mc-related"
            aria-label="More from the lineup"
            className="scroll-mt-16 border-t border-line bg-page"
          >
            <div className="mx-auto w-full max-w-7xl px-4 py-14 md:px-6 md:py-20">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <h2 className="font-serif text-2xl font-bold md:text-3xl">More from the lineup</h2>
                <Button
                  onClick={() => navigate({ page: 'motorcycles' })}
                  variant="outline"
                  className="min-h-11 border-line bg-transparent px-5 text-ink hover:bg-accent-wash hover:text-ink"
                >
                  View all models
                </Button>
              </div>
              <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {related.map((l, i) => (
                  <Reveal key={l.id} delay={i * 90} className="h-full">
                    <MotorcycleListingCard listing={l} />
                  </Reveal>
                ))}
              </div>
            </div>
          </section>
        ) : null}
      </div>
    </article>
  );
}

/** Group {group, label, value} rows by group, preserving encounter order. */
function specGroups(rows: WebsiteGroupedSpecRow[]): [string, WebsiteGroupedSpecRow[]][] {
  const map = new Map<string, WebsiteGroupedSpecRow[]>();
  for (const row of rows) {
    const key = row.group?.trim() || 'General';
    const list = map.get(key);
    if (list) list.push(row);
    else map.set(key, [row]);
  }
  return Array.from(map.entries());
}

// ─── Sibling row — another listed unit of the same model ──────────────────

function SiblingRow({
  unit,
  onBook,
  onOpen,
}: {
  unit: PublicMotorcycleCard;
  onBook: () => void;
  onOpen: () => void;
}) {
  const pill = availabilityPill(unit.availability);
  const priceLine =
    unit.price !== null ? formatNpr(unit.price) : 'Price on request';
  const cover = assetUrl(unit.images[0] ?? null);
  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`View listing for ${unit.variant ?? unit.model}`}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      className="flex cursor-pointer flex-col gap-5 rounded-xl border border-line bg-white p-4 shadow-sm transition-colors duration-300 hover:border-accent-brand md:flex-row md:items-center md:gap-7 md:p-5"
    >
      <div className="shrink-0 overflow-hidden rounded-lg border border-line md:w-44">
        <SafeImage
          src={cover}
          alt={`${unit.model ?? ''} ${unit.variant ?? ''}`}
          className="aspect-[16/10] w-full object-cover"
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h3 className="font-mono text-base font-bold tracking-tight text-ink uppercase md:text-lg">
            {unit.variant ?? unit.model}
          </h3>
          <span className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap', pill.tone)}>
            <span className="dot mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
            {pill.label}
          </span>
        </div>
        {unit.color ? (
          <p className="mt-2 text-sm text-ink/70">{unit.color}</p>
        ) : null}
        {unit.highlights.length > 0 ? (
          <p className="mt-1 line-clamp-1 text-xs text-ink/65">{unit.highlights.join(' · ')}</p>
        ) : null}
      </div>

      <div className="flex flex-col items-start gap-3 md:items-end">
        <p className="font-mono text-lg font-semibold text-ink md:text-xl">{priceLine}</p>
        <Button
          onClick={(e) => {
            e.stopPropagation();
            onBook();
          }}
          size="sm"
          className="min-h-10 bg-accent-brand px-4 text-ink hover:bg-accent-deep"
        >
          <CalendarClock className="h-4 w-4" aria-hidden />
          Book test ride
        </Button>
      </div>
    </article>
  );
}

// ─── Large decorative brand lockup for the photo-less hero fallback. ──────
function BrandMarkWatermark() {
  return (
    <span className="flex flex-col items-center gap-6">
      <svg viewBox="0 0 28 28" aria-hidden className="h-24 w-24 text-white/55">
        <rect x="1.25" y="1.25" width="25.5" height="25.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M4.5 21.75 L11.5 9 L15.75 15.5 L18.25 12 L23.5 21.75 Z" fill="currentColor" />
      </svg>
      <span className="font-mono text-sm font-bold tracking-[0.5em] text-white/55 uppercase">
        {SHOWROOM.name}
      </span>
    </span>
  );
}

function DetailSkeleton() {
  return (
    <div aria-hidden className="bg-page">
      <div className="mx-auto w-full max-w-7xl px-4 pt-6 md:px-6 md:pt-10">
        <Skeleton className="h-4 w-56 bg-accent-wash" />
        <div className="mt-6 grid grid-cols-1 items-start gap-8 md:mt-8 lg:grid-cols-12 lg:gap-12">
          <Skeleton className="aspect-[4/3] w-full rounded-xl bg-accent-wash lg:col-span-7" />
          <div className="space-y-4 lg:col-span-5">
            <Skeleton className="h-4 w-44 bg-accent-wash" />
            <Skeleton className="h-3 w-28 bg-accent-wash" />
            <Skeleton className="h-14 w-72 max-w-full bg-accent-wash" />
            <Skeleton className="h-4 w-60 bg-accent-wash" />
            <Skeleton className="h-3 w-52 bg-accent-wash" />
            <Skeleton className="h-9 w-44 bg-accent-wash" />
            <Skeleton className="h-10 w-44 bg-accent-wash" />
            <Skeleton className="h-12 w-full max-w-sm bg-accent-wash" />
          </div>
        </div>
      </div>
      <div className="mx-auto mt-12 w-full max-w-7xl px-4 md:px-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-none bg-accent-wash" />
          ))}
        </div>
        <div className="mt-12 space-y-4">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-32 rounded-xl bg-accent-wash" />
          ))}
        </div>
      </div>
    </div>
  );
}
