
'use client';

// Motorcycle LISTING DETAIL page — CFMOTO-style editorial presentation on the
// soft-sky theme: a cinematic dark hero + ink title cover, then airy white /
// pale-blue content chapters (the graphite title cover is the only large
// dark surface below the hero).
//
// Data source (the contract, see src/lib/backend/types.ts):
// - websiteService.motorcycleDetail(id) → PublicMotorcycleDetail: one staff-
//   published listing with the full editorial content curated in the staff
//   Website Management module (hero image, tagline, overview, design gallery,
//   engine specs, features, lifestyle photos, colours, tech specs).
// - websiteService.motorcycles() → sibling listings of the same model for the
//   "On the floor today" availability rows, and related listings for the rail.
//
// Structure: sticky full-viewport hero that the ink cover slides up over,
// chapter rail with scroll-spy on the left edge, topo-band facts strip,
// overview chapter with CTA strip, staff content chapters (colours / design / engine /
// features / lifestyle / specifications), sibling unit rows,
// inquiry chapter (shared InquiryForm) and a related-listings rail.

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
  PublicWebsiteSettings,
  WebsiteGroupedSpecRow,
} from '@/lib/backend/types';
import { formatNpr } from '@/lib/format';
import { SHOWROOM, showroomPhoneHref } from '@/lib/site-identity';
import { absoluteUrl, setPageMetadata } from '@/lib/seo';
import { motorcycleEntitySlug, routeHref } from '@/lib/website-routes';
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
  if (d.variants.length > 0) chapters.push({ id: 'colors', label: 'Colours' });
  if (d.designGallery.length > 0) chapters.push({ id: 'design', label: 'Design' });
  if (d.engineSpecs.length > 0) chapters.push({ id: 'engine', label: 'Engine' });
  if (d.features.length > 0) chapters.push({ id: 'features', label: 'Features' });
  if (d.lifestyleImages.length > 0) chapters.push({ id: 'lifestyle', label: 'Lifestyle' });

  // Show specs chapter if any variant has specs OR model has techSpecs
  const hasSpecs =
    d.techSpecs.length > 0 || d.variants.some((v) => v.specifications.length > 0);

  if (hasSpecs) chapters.push({ id: 'specs', label: 'Specs' });
  chapters.push({ id: 'units', label: 'Related' });

  return chapters;
}

/** Variant image is optional in older API/type deployments. */
function variantImageOf(
  variant: PublicMotorcycleDetail['variants'][number] | null,
): string | null {
  if (!variant) return null;
  const imageUrl = (variant as typeof variant & { imageUrl?: string | null }).imageUrl;
  return typeof imageUrl === 'string' && imageUrl.trim() ? imageUrl : null;
}

function updateMotorcycleMetadata(motorcycle: PublicMotorcycleDetail) {
  const name =
    [motorcycle.brand, motorcycle.model].filter(Boolean).join(' ') || 'Motorcycle';

  const image = assetUrl(motorcycle.heroImage || motorcycle.images[0] || null);

  setPageMetadata({
    title: `${name} for Sale in Pokhara — ${SHOWROOM.name}`,
    description:
      motorcycle.description?.trim() ||
      motorcycle.overview?.trim() ||
      motorcycle.tagline?.trim() ||
      `${name} specifications, availability and pricing from ${SHOWROOM.name} in Pokhara, Nepal.`,
      url: absoluteUrl(
        routeHref({
          page: 'motorcycle-detail',
          slug: motorcycle.slug,
          entitySlug: motorcycleEntitySlug(motorcycle.brand, motorcycle.model),
        }),
    ),
    image: absoluteUrl(image || '/images/og-cover.jpg'),
  });
}

function ChapterRail({
  brand,
  chapters,
  active,
}: {
  brand: string;
  chapters: Chapter[];
  active: string;
}) {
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
                active === c.id
                  ? 'font-bold text-white'
                  : 'text-white/60 hover:text-white/85',
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'h-px transition-all duration-300',
                  active === c.id
                    ? 'w-5 bg-white'
                    : 'w-3 bg-white/40 group-hover:w-5',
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

export function MotorcycleDetailPage({
  slug,
  settings,
  initialDetail = null,
  initialListings = null,
}: {
  slug: string;
  settings: PublicWebsiteSettings | null;
  initialDetail?: PublicMotorcycleDetail | null;
  initialListings?: PublicMotorcycleCard[] | null;
}) {
  const { navigate } = useApp();

  const initialMatches = initialDetail?.slug === slug;

  const [status, setStatus] = useState<LoadState>(
    initialMatches ? 'ready' : 'loading',
  );

  const [detail, setDetail] = useState<PublicMotorcycleDetail | null>(
    initialMatches ? initialDetail : null,
  );

  const [allListings, setAllListings] = useState<PublicMotorcycleCard[]>(
    initialListings ?? [],
  );

  const [loadError, setLoadError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [activeChapter, setActiveChapter] = useState('hero');

  // IMPORTANT:
  // All hooks must be declared before conditional returns.
  // Initialize the selected variant from the initial listing when available.
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    initialMatches ? initialDetail?.variants[0]?.id ?? null : null,
  );

  // Parallel fetch: this listing + the full published list (siblings + related).
  useEffect(() => {
    if (initialMatches && initialDetail) {
      setSelectedVariantId(initialDetail.variants[0]?.id ?? null);
      updateMotorcycleMetadata(initialDetail);
      return;
    }

    let alive = true;

    (async () => {
      setStatus('loading');
      setDetail(null);
      setAllListings([]);
      setActiveChapter('hero');
      window.scrollTo({ top: 0 });

      try {
        const [d, listings] = await Promise.all([
          websiteService.motorcycleDetail(slug),
          websiteService.motorcycles(),
        ]);

        if (!alive) return;

        setDetail(d);
        setSelectedVariantId(d.variants[0]?.id ?? null);
        setAllListings(Array.isArray(listings) ? listings : []);

        updateMotorcycleMetadata(d);
        setStatus('ready');
      } catch (err) {
        if (!alive) return;

        if (err instanceof ApiError && err.status === 404) {
          setStatus('not-found');
        } else {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Failed to load this motorcycle.',
          );
          setStatus('error');
        }
      }
    })();

    return () => {
      alive = false;
    };
  }, [slug, retry, initialMatches, initialDetail, initialListings]);

  const chapters = useMemo(
    () => (detail ? chaptersFor(detail) : []),
    [detail],
  );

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

        if (el && el.getBoundingClientRect().top <= line) {
          current = chapter.id;
        }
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

  const scrollToInquiry = () => {
    document
      .getElementById('inquiry')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // ── States: loading / not found / error ────────────────────────────────

  if (status === 'loading') {
    return <DetailSkeleton />;
  }

  if (status === 'not-found') {
    return (
      <section className="bg-page py-24 text-ink">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <div className="mx-auto flex max-w-md flex-col items-center rounded-lg border border-line bg-white p-8 text-center shadow-sm">
            <SearchX className="h-8 w-8 text-ink/65" aria-hidden />

            <h1 className="mt-3 font-serif text-2xl font-semibold">
              Listing not found
            </h1>

            <p className="mt-2 text-sm text-ink/60">
              No listing lives at this address. It may have been unpublished by
              the showroom.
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

            <h1 className="mt-3 font-serif text-xl font-semibold">
              We couldn&apos;t load this motorcycle.
            </h1>

            <p className="mt-1 text-sm text-ink/60">
              {loadError ?? 'Please try again.'}
            </p>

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

  // ── Ready: derive everything from the staff-curated model listing ───────

  const name = detail.model ?? 'CFMoto motorcycle';

  // Derive the selected variant from state.
  // This is NOT a hook, so it is safe to keep below the conditional returns.
  const selectedVariant =
    detail.variants.find((v) => v.id === selectedVariantId) ??
    detail.variants[0] ??
    null;
  const selectedVariantImage = assetUrl(variantImageOf(selectedVariant));

  const priceLine =
    selectedVariant?.priceNpr != null
      ? formatNpr(selectedVariant.priceNpr)
      : null;

  const kicker = [detail.brand ?? 'CFMoto', detail.year ? `MY${detail.year}` : null]
    .filter(Boolean)
    .join(' · ');

  const heroUrl =
    assetUrl(detail.heroImage) ?? assetUrl(detail.images[0] ?? null);

  const gallery =
    detail.designGallery.length > 0
      ? detail.designGallery
      : detail.images.slice(1);

  const paragraphs = (detail.overview ?? detail.description ?? '')
    .split('\n\n')
    .map((p) => p.trim())
    .filter(Boolean);

  const lead = paragraphs[0] ?? null;
  const rest = paragraphs.slice(1);

  // Related models from the full listing (different model, same brand or any).
  const siblings = allListings
    .filter(
      (l) =>
        l.id !== detail.id &&
        l.brand === detail.brand &&
        l.model === detail.model,
    )
    .slice(0, 4);

  const related = allListings
    .filter(
      (l) =>
        l.id !== detail.id &&
        !(l.brand === detail.brand && l.model === detail.model),
    )
    .slice(0, 3);

  const facts: { label: string; value: string }[] = [];

  if (detail.year) {
    facts.push({ label: 'Model year', value: String(detail.year) });
  }

  if (detail.category) {
    facts.push({ label: 'Category', value: detail.category });
  }

  if (selectedVariant?.color) {
    facts.push({ label: 'Colour', value: selectedVariant.color });
  }

  if (priceLine) {
    facts.push({ label: 'Price', value: priceLine });
  }

  if (detail.variants.length > 1) {
    facts.push({
      label: 'Variants',
      value: String(detail.variants.length),
    });
  }

  return (
    <article className="bg-page text-ink">
      <ChapterRail
        brand={(detail.brand ?? 'CFMOTO').toUpperCase()}
        chapters={chapters}
        active={activeChapter}
      />

      {/* ── Sticky hero — the photo stays pinned while the ink cover below
          slides up over it. Only a bottom scrim touches the photo. ──────── */}
      <header
        id="mc-hero"
        className="sticky top-0 z-0 h-svh w-full overflow-hidden"
      >
        {heroUrl ? (
          <SafeImage
            src={heroUrl}
            alt={`${name} — hero`}
            className="kenburns-loop h-full w-full object-cover object-center"
            loading="eager"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#3A4550] via-[#2B343C] to-[#1F262C]">
            <span className="scale-125 opacity-30 md:scale-150" aria-hidden>
              <BrandMarkWatermark />
            </span>
          </div>
        )}

        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-ink/80 via-ink/35 to-transparent"
        />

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

      {/* ── Model title cover — clean editorial layout with selected variant ── */}
      <div className="relative z-10 bg-page text-ink">
        <section
          aria-label={`${name} title`}
          className="overflow-hidden border-t border-line bg-[#F4F4F2]"
        >
          <div className="mx-auto grid w-full max-w-7xl items-center gap-6 px-4 py-12 md:px-6 md:py-16 lg:min-h-[570px] lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)] lg:gap-8 lg:py-12">
            <Reveal className="relative z-10 max-w-xl">
              {kicker ? (
                <p className="flex items-center gap-3 font-mono text-[11px] tracking-[0.3em] text-ink/55 uppercase md:text-xs">
                  <span className="h-px w-8 bg-accent-brand" aria-hidden />
                  {kicker}
                </p>
              ) : null}

              <h1 className="mt-4 font-serif text-5xl leading-[0.95] font-bold tracking-tight break-words md:text-7xl">
                {name}
              </h1>

              {detail.tagline ? (
                <p className="mt-4 max-w-lg font-serif text-lg leading-relaxed italic text-ink/65 md:text-xl">
                  {detail.tagline}
                </p>
              ) : null}

              <div className="mt-7">
                {priceLine ? (
                  <p className="font-mono text-2xl font-bold tracking-tight text-ink md:text-3xl">
                    {priceLine}
                  </p>
                ) : (
                  <p className="font-mono text-xl font-semibold text-ink/65">
                    Price on request
                  </p>
                )}
                {selectedVariant?.color ? (
                  <p className="mt-2 font-mono text-xs tracking-[0.16em] text-ink/55 uppercase">
                    Selected variant: {selectedVariant.name}
                    {selectedVariant.color ? ` · ${selectedVariant.color}` : ''}
                  </p>
                ) : null}
              </div>

              <div className="mt-8 flex flex-wrap gap-3">
                <Button
                  onClick={() => navigate({ page: 'test-ride' })}
                  className="min-h-12 bg-ink px-7 text-white hover:bg-accent-brand hover:text-ink"
                >
                  <CalendarClock className="h-4 w-4" aria-hidden />
                  Book a test ride
                </Button>

                <Button
                  onClick={() => scrollToInquiry()}
                  variant="outline"
                  className="min-h-12 border-ink/25 bg-transparent px-6 text-ink hover:border-ink hover:bg-ink hover:text-white"
                >
                  <MessagesSquare className="h-4 w-4" aria-hidden />
                  Ask a question
                </Button>

                {settings?.phone ? (
                  <Button
                    asChild
                    variant="ghost"
                    className="min-h-12 px-4 text-ink/70 hover:bg-ink/5 hover:text-ink"
                  >
                    <a href={showroomPhoneHref(settings.phone) ?? undefined}>
                      <Phone className="h-4 w-4" aria-hidden />
                      {settings.phone}
                    </a>
                  </Button>
                ) : null}
              </div>
            </Reveal>

            <div className="relative flex min-h-[290px] flex-col justify-end lg:min-h-[490px]">
              <span
                aria-hidden
                className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 select-none font-mono text-[clamp(7rem,18vw,17rem)] font-black leading-none tracking-[-0.1em] text-white"
              >
                {detail.displacement ? `${detail.displacement}` : ''}
              </span>

              <div className="relative flex min-h-[250px] flex-1 items-center justify-center lg:min-h-[390px]">
                {selectedVariantImage ? (
                  <SafeImage
                    src={selectedVariantImage}
                    alt={`${name} in ${selectedVariant?.color ?? selectedVariant?.name ?? 'selected colour'}`}
                    className="relative z-[1] max-h-[clamp(250px,39vw,470px)] w-full object-contain mix-blend-multiply drop-shadow-[0_22px_18px_rgba(0,0,0,0.12)]"
                    loading="eager"
                  />
                ) : (
                  <div className="relative z-[1] flex min-h-[250px] w-full items-center justify-center px-6 text-center lg:min-h-[390px]">
                    <p className="max-w-xs font-mono text-xs leading-relaxed tracking-[0.16em] text-ink/40 uppercase">
                      Variant image will appear here when a photo is assigned to this colour.
                    </p>
                  </div>
                )}
              </div>

              {detail.variants.length > 0 ? (
                <div className="relative z-[2] mt-4 flex flex-wrap items-center justify-end gap-x-5 gap-y-3 border-t border-ink/10 pt-4">
                  <span className="mr-auto font-mono text-[10px] tracking-[0.22em] text-ink/55 uppercase">
                    Choose variant
                  </span>
                  {detail.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      aria-label={`Select variant ${v.name}${v.color ? `, colour ${v.color}` : ''}`}
                      aria-pressed={selectedVariantId === v.id}
                      className="group flex items-center gap-2.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-strong focus-visible:ring-offset-4"
                    >
                      <span
                        className={cn(
                          'inline-flex h-9 w-9 items-center justify-center rounded-full border bg-white p-1 transition-all',
                          selectedVariantId === v.id
                            ? 'border-ink ring-1 ring-ink ring-offset-2'
                            : 'border-ink/15 hover:border-ink/50',
                        )}
                      >
                        <span
                          className="h-full w-full rounded-full border border-ink/10"
                          style={{ backgroundColor: v.colorHex ?? '#A3A3A3' }}
                          aria-hidden
                        />
                      </span>
                      <span
                        className={cn(
                          'max-w-40 text-left font-mono text-[10px] leading-snug transition-colors',
                          selectedVariantId === v.id
                            ? 'font-bold text-ink'
                            : 'text-ink/55 group-hover:text-ink',
                        )}
                      >
                        {v.name}
                        {v.color && v.color !== v.name ? (
                          <span className="mt-0.5 block text-[9px] font-normal text-ink/50">
                            {v.color}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </section>

        {/* ── Facts strip — topo contour band, real backend data only ────── */}
        <section aria-label="Key facts" className="topo-band border-y border-ink/10">
          <div className="mx-auto flex w-full max-w-7xl flex-col divide-y divide-ink/10 px-4 md:px-6 sm:flex-row sm:divide-y-0">
            {facts.map((fact, i) => (
              <div
                key={fact.label}
                className={cn(
                  'group relative flex-1 overflow-hidden px-1 py-6 md:py-9',
                  i > 0 && 'sm:border-l sm:border-ink/10 sm:pl-6',
                )}
              >
                <Reveal delay={i * 70}>
                  <p className="font-mono text-xl leading-tight font-bold text-ink transition-colors duration-300 group-hover:text-accent-strong md:text-2xl">
                    {fact.value}
                  </p>

                  <p className="mt-1.5 font-mono text-[10px] tracking-[0.25em] text-ink/65 uppercase">
                    {fact.label}
                  </p>

                  <span
                    aria-hidden
                    className="absolute bottom-0 left-0 h-[2px] w-0 bg-accent-brand transition-[width] duration-500 ease-out group-hover:w-full sm:left-6"
                  />
                </Reveal>
              </div>
            ))}
          </div>
        </section>

        {/* ── Chapter · Overview — serif lead + CTA strip ─────────────────── */}
        {lead || rest.length > 0 ? (
          <section
            id="mc-overview"
            aria-label="Overview"
            className="scroll-mt-16 bg-page text-ink"
          >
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
                      <li
                        key={i}
                        className="flex items-start gap-2.5 text-sm text-ink/80"
                      >
                        <span
                          aria-hidden
                          className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent-brand"
                        />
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
                  onClick={() => navigate({ page: 'test-ride' })}
                  className="group inline-flex min-h-12 items-center gap-3 rounded-full bg-ink px-7 text-sm font-semibold text-white transition-colors duration-300 hover:bg-accent-brand hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                >
                  Book a test ride

                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1.5"
                    aria-hidden
                  />
                </button>

                {settings?.phone ? (
                  <a
                    href={showroomPhoneHref(settings.phone) ?? undefined}
                    className="group inline-flex min-h-12 items-center gap-2.5 rounded-full border border-ink/20 px-6 text-sm font-semibold text-ink transition-colors duration-300 hover:border-ink hover:bg-ink hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                  >
                    <Phone className="h-4 w-4" aria-hidden />
                    Call the showroom
                  </a>
                ) : null}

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

        {/* ── Chapter · Colours — positioned before Design & styling ─────── */}
        {detail.variants.length > 0 ? (
          <section
            id="mc-colors"
            aria-label="Colours"
            className="scroll-mt-16 border-t border-line bg-mist"
          >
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
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink/60">
                    Choose a complete variant configuration. The selected option updates the motorcycle image, price and variant specifications.
                  </p>
                </div>
                <p className="font-mono text-xs tracking-[0.25em] text-ink/65 uppercase">
                  {detail.variants.length} variant{detail.variants.length === 1 ? '' : 's'}
                </p>
              </Reveal>

              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                {detail.variants.map((v, i) => {
                  const variantImage = assetUrl(variantImageOf(v));
                  const selected = selectedVariantId === v.id;

                  return (
                    <Reveal key={v.id} delay={Math.min(i, 4) * 60}>
                      <button
                        type="button"
                        onClick={() => setSelectedVariantId(v.id)}
                        aria-pressed={selected}
                        aria-label={`Select variant ${v.name}${v.color ? `, colour ${v.color}` : ''}`}
                        className={cn(
                          'group flex min-h-36 w-full overflow-hidden rounded-xl border bg-white text-left shadow-sm transition-all',
                          selected
                            ? 'border-accent-strong ring-2 ring-accent-brand/30 shadow-md'
                            : 'border-line hover:border-accent-brand hover:shadow-md',
                        )}
                      >
                        <div className="relative flex w-[43%] shrink-0 items-center justify-center overflow-hidden bg-[#F1F1EF]">
                          {variantImage ? (
                            <SafeImage
                              src={variantImage}
                              alt={`${name} in ${v.color ?? v.name}`}
                              className="h-full min-h-36 w-full object-contain mix-blend-multiply transition-transform duration-500 group-hover:scale-105"
                            />
                          ) : (
                            <span
                              className="h-12 w-12 rounded-full border border-ink/15 shadow-inner"
                              style={{ backgroundColor: v.colorHex ?? '#A3A3A3' }}
                              aria-hidden
                            />
                          )}
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col justify-center p-4 md:p-5">
                          <span className="flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] text-ink/45 uppercase">
                            <span
                              className="h-4 w-4 shrink-0 rounded-full border border-ink/15"
                              style={{ backgroundColor: v.colorHex ?? '#A3A3A3' }}
                              aria-hidden
                            />
                            Variant configuration
                          </span>
                          <span className="mt-2 font-serif text-lg leading-snug font-bold text-ink">
                            {v.name}
                          </span>
                          {v.color ? (
                            <span className="mt-1 font-mono text-xs text-ink/60">
                              Colour: {v.color}
                            </span>
                          ) : null}
                          {v.priceNpr != null ? (
                            <span className="mt-1 font-mono text-xs text-ink/60">
                              {formatNpr(v.priceNpr)}
                            </span>
                          ) : null}
                          <span className={cn(
                            'mt-4 inline-flex w-fit rounded-full px-3 py-1.5 font-mono text-[10px] font-bold tracking-[0.12em] uppercase',
                            selected ? 'bg-accent-brand text-ink' : 'border border-line text-ink/55',
                          )}>
                            {selected ? 'Selected' : 'Select variant'}
                          </span>
                        </div>
                      </button>
                    </Reveal>
                  );
                })}
              </div>
            </div>
          </section>
        ) : null}

        {/* ── Chapter · Design & styling gallery ──────────────────────────── */}
        {gallery.length > 0 ? (
          <section
            id="mc-design"
            aria-label="Design and styling"
            className="scroll-mt-16 border-t border-line bg-white"
          >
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
                  <Reveal
                    key={`${img}-${i}`}
                    delay={Math.min(i, 4) * 70}
                    className={cn(i === 0 && 'md:col-span-2')}
                  >
                    <div className="group overflow-hidden rounded-xl border border-line shadow-sm">
                      <SafeImage
                        src={assetUrl(img)}
                        alt={`${name} — design photo ${i + 1}`}
                        className={cn(
                          'w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]',
                          i === 0
                            ? 'aspect-[16/10] md:aspect-[21/10]'
                            : 'aspect-[4/3]',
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
          <section
            id="mc-engine"
            aria-label="Engine and performance"
            className="scroll-mt-16 border-t border-line bg-mist"
          >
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
          <section
            id="mc-features"
            aria-label="Features and technology"
            className="scroll-mt-16 bg-page text-ink"
          >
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

                      <p className="mt-3 text-sm leading-relaxed text-ink/70">
                        {f.description}
                      </p>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {/* ── Chapter · Lifestyle gallery ─────────────────────────────────── */}
        {detail.lifestyleImages.length > 0 ? (
          <section
            id="mc-lifestyle"
            aria-label="Lifestyle photography"
            className="scroll-mt-16 border-t border-line bg-white"
          >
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

        {/* ── Chapter · Full specifications ────────────────────────────────── */}
        {(
          detail.techSpecs.length > 0 ||
          (selectedVariant && selectedVariant.specifications.length > 0)
        ) ? (
          <section
            id="mc-specs"
            aria-label="Technical specifications"
            className="scroll-mt-16 bg-page text-ink"
          >
            <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-24">
              <Reveal className="max-w-2xl">
                <p className="flex items-center gap-3 font-mono text-xs tracking-[0.35em] text-ink/65 uppercase">
                  <span className="h-px w-8 bg-accent-brand" aria-hidden />
                  Specifications
                </p>

                <h2 className="mt-3 font-serif text-3xl font-bold tracking-tight md:text-5xl">
                  The fine print, front and centre.
                </h2>

                {detail.variants.length > 1 && selectedVariant ? (
                  <p className="mt-2 font-mono text-xs text-ink/60">
                    Showing specs for: {selectedVariant.name}
                    {selectedVariant.color ? ` · ${selectedVariant.color}` : ''}
                  </p>
                ) : null}
              </Reveal>

              {/* Model-level tech specs (shared across all variants) */}
              {detail.techSpecs.length > 0 ? (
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

                              <dd className="text-sm font-medium text-ink">
                                {row.value}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    </Reveal>
                  ))}
                </div>
              ) : null}

              {/* Variant-level specifications */}
              {selectedVariant &&
              selectedVariant.specifications.length > 0 ? (
                <div className="mt-5 space-y-5">
                  {variantSpecGroups(selectedVariant.specifications).map(
                    ([group, specs]) => (
                      <Reveal key={group}>
                        <div className="rounded-xl border border-line bg-white p-6 shadow-sm md:p-8">
                          <h3 className="font-mono text-sm font-bold uppercase tracking-[0.2em] text-accent-strong">
                            {group}
                          </h3>

                          <dl className="mt-4 grid gap-x-10 sm:grid-cols-2">
                            {specs.map((spec, i) => (
                              <div
                                key={`${spec.key}-${i}`}
                                className="flex flex-col gap-1 border-b border-line/70 py-3 last:border-0"
                              >
                                <dt className="font-mono text-[11px] uppercase tracking-[0.15em] text-ink/65">
                                  {spec.key.replace(/_/g, ' ')}
                                </dt>

                                <dd className="text-sm font-medium text-ink">
                                  {spec.value}
                                  {spec.unit ? ` ${spec.unit}` : ''}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        </div>
                      </Reveal>
                    ),
                  )}
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* ── Chapter · Related models from the lineup ────────────────────── */}
        <section
          id="mc-units"
          aria-label="More from the lineup"
          className="scroll-mt-16 border-t border-line bg-white"
        >
          <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-24">
            <Reveal className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-xl">
                <p className="flex items-center gap-3 font-mono text-xs tracking-[0.35em] text-ink/65 uppercase">
                  <span className="h-px w-8 bg-accent-brand" aria-hidden />
                  Explore further
                </p>

                <h2 className="mt-3 font-serif text-3xl font-bold tracking-tight md:text-5xl">
                  More from the lineup
                </h2>
              </div>
            </Reveal>

            {siblings.length === 0 && related.length === 0 ? (
              <Reveal delay={100} className="mt-10">
                <div className="flex flex-col items-start gap-4 rounded-xl border border-line bg-mist p-6 md:flex-row md:items-center md:justify-between md:p-8">
                  <div>
                    <p className="font-serif text-xl font-semibold text-ink">
                      Explore the full CFMoto lineup.
                    </p>

                    <p className="mt-1 text-sm text-ink/60">
                      Browse all published models at Buddha Chowk.
                    </p>
                  </div>

                  {settings?.phone ? (
                    <a
                      href={showroomPhoneHref(settings.phone) ?? undefined}
                      className="inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-md border border-line bg-white px-5 font-mono text-xs font-bold tracking-[0.2em] text-ink uppercase transition-colors hover:border-accent-strong hover:bg-accent-wash"
                    >
                      <Phone className="h-4 w-4" aria-hidden />
                      {settings.phone}
                    </a>
                  ) : null}
                </div>
              </Reveal>
            ) : (
              <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {[...siblings, ...related].slice(0, 3).map((l, i) => (
                  <Reveal key={l.id} delay={i * 90} className="h-full">
                    <MotorcycleListingCard listing={l} />
                  </Reveal>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ── Chapter · Inquiry ────────────────────────────────────────────── */}
        <section
          id="inquiry"
          aria-label="Enquire"
          className="scroll-mt-16 border-t border-line bg-mist"
        >
          <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-24">
            <Reveal className="max-w-2xl">
              <p className="flex items-center gap-3 font-mono text-xs tracking-[0.35em] text-ink/65 uppercase">
                <span className="h-px w-8 bg-accent-brand" aria-hidden />
                Enquiries
              </p>

              <div className="mt-6 rounded-xl border border-line bg-white p-6 text-ink shadow-sm md:p-8">
                <InquiryForm
                  subjectType="PRICE_QUOTE"
                  motorcycleId={detail.id}
                  heading={`Enquire about the ${name}`}
                  blurb="Leave your number — our sales team calls back within working hours."
                  tone="light"
                />
              </div>
            </Reveal>
          </div>
        </section>

        {/* Related handled in mc-units above */}
      </div>
    </article>
  );
}

/** Group {group, label, value} rows by group, preserving encounter order. */
function specGroups(
  rows: WebsiteGroupedSpecRow[],
): [string, WebsiteGroupedSpecRow[]][] {
  const map = new Map<string, WebsiteGroupedSpecRow[]>();

  for (const row of rows) {
    const key = row.group?.trim() || 'General';
    const list = map.get(key);

    if (list) {
      list.push(row);
    } else {
      map.set(key, [row]);
    }
  }

  return Array.from(map.entries());
}

/** Group variant PublicSpecRow[] by spec group. */
function variantSpecGroups(
  specs: import('@/lib/backend/types').PublicSpecRow[],
): [string, import('@/lib/backend/types').PublicSpecRow[]][] {
  const map = new Map<
    string,
    import('@/lib/backend/types').PublicSpecRow[]
  >();

  for (const spec of specs) {
    const key = spec.group?.trim() || 'General';
    const list = map.get(key);

    if (list) {
      list.push(spec);
    } else {
      map.set(key, [spec]);
    }
  }

  return Array.from(map.entries());
}

// ─── Large decorative brand lockup for the photo-less hero fallback. ──────
function BrandMarkWatermark() {
  return (
    <span className="flex flex-col items-center gap-6">
      <svg
        viewBox="0 0 28 28"
        aria-hidden
        className="h-24 w-24 text-white/55"
      >
        <rect
          x="1.25"
          y="1.25"
          width="25.5"
          height="25.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />

        <path
          d="M4.5 21.75 L11.5 9 L15.75 15.5 L18.25 12 L23.5 21.75 Z"
          fill="currentColor"
        />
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
      <div className="h-svh w-full bg-accent-wash" />

      <div className="mx-auto w-full max-w-7xl px-4 pt-16 md:px-6">
        <Skeleton className="h-4 w-52 bg-accent-wash" />
        <Skeleton className="mt-5 h-14 w-80 max-w-full bg-accent-wash md:h-20" />
        <Skeleton className="mt-6 h-4 w-64 bg-accent-wash" />
      </div>

      <div className="mx-auto mt-12 w-full max-w-7xl px-4 md:px-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton
              key={i}
              className="h-24 rounded-none bg-accent-wash"
            />
          ))}
        </div>

        <div className="mt-12 space-y-4">
          {[0, 1].map((i) => (
            <Skeleton
              key={i}
              className="h-32 rounded-xl bg-accent-wash"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
