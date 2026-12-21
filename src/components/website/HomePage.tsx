'use client';

// Public landing page — soft-sky editorial layout driven entirely by staff-
// managed website content (Spring backend, GET /api/public/website/home):
//   • Hero SLIDESHOW — staff hero banners first; falls back to the featured
//     motorcycle listings, then to a neutral state when nothing is published.
//     The hero stays cinematic: full-bleed dark photography with elegant
//     text overlays (one of the few deliberately dark surfaces on the site).
//   • "Featured motorcycles" — interactive SPOTLIGHT: a large photo panel of
//     the staff-starred listing with price, highlights and test-ride CTAs
//     always visible; switch bikes via the thumbnail rail. Presented as a
//     premium product showcase — no inventory-status badges here (availability
//     stays on the motorcycle detail pages and staff inventory screens).
//   • Promotional sections — HOME page content sections from Pages & Settings.
//   • "Featured gear & parts" — clean white product-card grid of backend-
//     published products.
//   • Catalog duo band — pale-blue accessories tile beside a cinematic
//     spare-parts tile, linking into the two catalogs.
//   • "Locate us" — full-bleed showroom photo with address/hours/phone CTAs
//     (the selected dark cinematic moment alongside the hero).
//   • Accent test-ride band.
// No hardcoded inventory or copy; empty sections are hidden, not faked.

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Phone,
  TriangleAlert,
} from 'lucide-react';
import type {
  PublicBanner,
  PublicMotorcycleCard,
  PublicProductCard,
  PublicSection,
  PublicWebsiteHome,
} from '@/lib/backend/types';
import { assetUrl } from '@/lib/backend/client';
import { SHOWROOM, showroomMapUrl, showroomPhoneHref } from '@/lib/site-identity';
import { useApp } from '@/components/providers/AppProvider';
import type { WebsiteRoute } from '@/lib/types';
import { BrandMark } from '@/components/brand/BrandMark';
import { SafeImage } from '@/components/SafeImage';
import { Reveal } from '@/components/website/Reveal';
import { formatNpr } from '@/lib/format';
import { formatModelStartingPrice } from '@/components/website/MotorcycleCard';
import { ProductCard } from '@/components/website/ProductCard';
import { RouteLink } from '@/components/website/RouteLink';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { motorcycleEntitySlug } from '@/lib/website-routes';

// ─── Small helpers ─────────────────────────────────────────────────────

interface HomeErrorPanelProps {
  message: string;
  onRetry: () => void;
}

function HomeErrorPanel({ message, onRetry }: HomeErrorPanelProps) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-24">
      <div className="mx-auto flex max-w-md flex-col items-center rounded-xl border border-line bg-white p-8 text-center shadow-sm">
        <TriangleAlert className="h-8 w-8 text-warn" aria-hidden />
        <h1 className="mt-3 font-serif text-xl font-semibold text-ink">We couldn&apos;t load the showroom</h1>
        <p className="mt-1 text-sm text-[#687780]">{message} — please check your connection and try again.</p>
        <Button
          onClick={onRetry}
          className="mt-5 min-h-11 bg-accent-brand px-6 text-ink hover:bg-accent-deep"
        >
          Try again
        </Button>
      </div>
    </div>
  );
}

function HomeLoadingState() {
  return (
    <div aria-hidden className="bg-page">
      <Skeleton className="h-[540px] w-full rounded-none bg-accent-wash md:h-[72vh] md:min-h-[540px]" />
      <div className="mx-auto w-full max-w-7xl px-4 py-12 md:px-6 md:py-16">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-80 rounded-xl bg-accent-wash" />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Staff CTA target (banner/section ctaView) → website route. */
function ctaRoute(view: string | null): WebsiteRoute {
  switch ((view ?? '').toLowerCase()) {
    case 'motorcycles':
      return { page: 'motorcycles' };
    case 'accessories':
      return { page: 'accessories' };
    case 'services':
      return { page: 'after-sales' };
    default:
      return { page: 'contact' };
  }
}

// ─── Hero slideshow (the cinematic header) ─────────────────────────────

interface SlideAction {
  label: string;
  onSelect: () => void;
  variant?: 'primary' | 'outline';
}

interface Slide {
  key: string;
  image: string | null;
  kicker: string;
  title: string;
  blurb: string;
  actions?: SlideAction[];
}

function PhotoSlideshow({ slides, heightClass, label }: {
  slides: Slide[];
  heightClass: string;
  label: string;
}) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const count = slides.length;

  const go = useCallback(
    (dir: 1 | -1) => setActive((a) => (a + dir + count) % count),
    [count],
  );

  // Auto-advance every 6s. The timer restarts whenever `active` changes
  // (arrows / dots / auto), so a manual navigation always gets a full 6s
  // before the next auto-advance. Hover / focus pauses it.
  useEffect(() => {
    if (paused || count <= 1) return;
    const timer = setInterval(() => setActive((a) => (a + 1) % count), 6000);
    return () => clearInterval(timer);
  }, [paused, count, active]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label={label}
      className={`relative w-full overflow-hidden bg-ink ${heightClass}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        const start = touchStartX.current;
        const end = e.changedTouches[0]?.clientX ?? null;
        touchStartX.current = null;
        if (start === null || end === null) return;
        const delta = end - start;
        if (Math.abs(delta) > 48) go(delta < 0 ? 1 : -1);
      }}
    >
      {slides.map((slide, i) => (
        <div
          key={slide.key}
          role="group"
          aria-roledescription="slide"
          aria-label={`${i + 1} of ${count}: ${slide.title}`}
          aria-hidden={i !== active}
          className={`absolute inset-0 transition-opacity duration-700 ease-out ${
            i === active ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <div
            className={`absolute inset-0 transition-transform duration-[1600ms] ease-out ${
              paused ? 'scale-[1.045]' : 'scale-100'
            }`}
          >
            <SafeImage
              src={slide.image}
              alt={slide.title}
              loading={i === 0 ? 'eager' : 'lazy'}
              className={`h-full w-full object-cover ${i === active ? 'kenburns' : ''}`}
            />
          </div>
          {/* Cinematic scrims: heavier at the base for the copy, plus a soft
              left veil so white type keeps contrast over bright photos. */}
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/50 to-ink/5" aria-hidden />
          <div className="absolute inset-0 bg-gradient-to-r from-ink/55 via-ink/10 to-transparent" aria-hidden />
          <div className="absolute inset-x-0 bottom-0">
            <div className="mx-auto w-full max-w-7xl px-4 pb-14 md:px-6 md:pb-20">
              <p className="border-l-2 border-accent-brand pl-3 font-mono text-[11px] uppercase tracking-[0.3em] text-white/90 md:text-xs">
                {slide.kicker}
              </p>
              {/* The hero slide title is the page's primary H1. Only the
                  active slide keeps the H1 element — hidden carousel
                  siblings render the same copy as a plain paragraph so the
                  page has exactly one H1 at any time. */}
              {i === active ? (
                <h1 className="mt-4 max-w-2xl font-serif text-4xl leading-[1.02] font-bold tracking-tight text-white md:text-6xl">
                  {slide.title}
                </h1>
              ) : (
                <p
                  className="mt-4 max-w-2xl font-serif text-4xl leading-[1.02] font-bold tracking-tight text-white md:text-6xl"
                  aria-hidden="true"
                >
                  {slide.title}
                </p>
              )}
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/85 line-clamp-3 md:text-base">
                {slide.blurb}
              </p>
              {slide.actions && slide.actions.length > 0 ? (
                <div className="mt-6 flex flex-wrap gap-3">
                  {slide.actions.map((action, ai) =>
                    action.variant === 'outline' ? (
                      <Button
                        key={`act-${ai}-${action.label}`}
                        variant="outline"
                        onClick={action.onSelect}
                        className="min-h-11 border-white/40 bg-transparent px-6 text-white hover:border-white hover:bg-white/10 hover:text-white"
                      >
                        {action.label}
                      </Button>
                    ) : (
                      <Button
                        key={`act-${ai}-${action.label}`}
                        onClick={action.onSelect}
                        className="min-h-11 bg-accent-brand px-6 text-ink hover:bg-accent-deep"
                      >
                        {action.label}
                      </Button>
                    ),
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ))}

      {count > 1 ? (
        <>
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Previous slide"
            className="absolute left-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-ink/40 text-white backdrop-blur transition-colors hover:bg-ink/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand md:left-5"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Next slide"
            className="absolute right-3 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-ink/40 text-white backdrop-blur transition-colors hover:bg-ink/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand md:right-5"
          >
            <ChevronRight className="h-5 w-5" aria-hidden />
          </button>
          <div className="absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2" role="tablist" aria-label="Choose slide">
            {slides.map((slide, i) => (
              <button
                key={slide.key}
                type="button"
                role="tab"
                aria-selected={i === active}
                aria-label={`Go to slide ${i + 1} — ${slide.title}`}
                onClick={() => setActive(i)}
                className={`h-2 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-1 focus-visible:ring-offset-ink ${
                  i === active ? 'w-8 bg-accent-brand' : 'w-2 bg-white/50 hover:bg-white/80'
                }`}
              />
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}

// ─── Section header (editorial kicker + serif title + inline actions) ──

function SectionTextAction({ label, onSelect }: { label: string; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="group inline-flex items-center gap-1.5 rounded-md px-1 py-1 font-mono text-xs font-bold uppercase tracking-[0.2em] text-ink transition-colors outline-none hover:text-accent-strong focus-visible:ring-2 focus-visible:ring-accent-brand"
    >
      {label}
      <ArrowRight
        className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
        aria-hidden
      />
    </button>
  );
}

function SectionHeader({
  kicker,
  title,
  titleId,
  lede,
  actions = [],
  className,
}: {
  kicker: string;
  title: string;
  titleId?: string;
  lede?: string;
  actions?: { key: string; label: string; onSelect: () => void }[];
  className?: string;
}) {
  return (
    <Reveal className={cn('flex flex-wrap items-end justify-between gap-x-8 gap-y-4', className)}>
      <div className="max-w-2xl">
        <p className="flex items-center gap-3 font-mono text-xs tracking-[0.35em] text-accent-strong uppercase">
          <span className="h-px w-8 bg-accent-brand" aria-hidden />
          {kicker}
        </p>
        <h2 id={titleId} className="mt-3 font-serif text-3xl font-bold tracking-tight text-ink md:text-4xl">
          {title}
        </h2>
        {lede ? <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink/70 md:text-[15px]">{lede}</p> : null}
      </div>
      {actions.length > 0 ? (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pb-1">
          {actions.map((a) => (
            <SectionTextAction key={a.key} label={a.label} onSelect={a.onSelect} />
          ))}
        </div>
      ) : null}
    </Reveal>
  );
}

// ─── Hero slide builders ───────────────────────────────────────────────

function bannerSlides(banners: PublicBanner[], navigate: (r: WebsiteRoute) => void): Slide[] {
  return banners.map((b) => {
    const action = b.ctaLabel
      ? {
          label: b.ctaLabel,
          onSelect: () => navigate(ctaRoute(b.ctaView)),
        }
      : undefined;
    // Only append the standing test-ride CTA when the banner's own CTA is
    // not already a test-ride invitation (avoids duplicated buttons).
    const ctaIsTestRide = /test\s*ride/i.test(b.ctaLabel ?? '');
    return {
      key: b.id,
      image: assetUrl(b.imageUrl),
      kicker: 'HIMALAYAN AUTO',
      title: b.title,
      blurb: b.subtitle ?? 'Visit us at Buddha Chowk, Pokhara.',
      actions: [
        ...(action ? [action] : []),
        ...(!ctaIsTestRide
          ? [{ label: 'Book a test ride', onSelect: () => navigate({ page: 'test-ride' }), variant: 'outline' as const }]
          : []),
      ],
    };
  });
}

function listingSlides(listings: PublicMotorcycleCard[], navigate: (r: WebsiteRoute) => void): Slide[] {
  return listings.slice(0, 5).map((l) => ({
    key: l.id,
    image: assetUrl(l.images[0] ?? null),
    kicker: `${l.brand ?? 'CFMoto'} · ${l.year ?? ''}`.trim(),
    title: l.model ?? 'CFMoto',
    blurb: l.tagline ?? 'Book a test ride at Buddha Chowk, Pokhara.',
    actions: [
      { label: 'Explore the lineup', onSelect: () => navigate({ page: 'motorcycles' }) },
      { label: 'Book test ride', onSelect: () => navigate({ page: 'test-ride' }), variant: 'outline' as const },
    ],
  }));
}

// ─── Featured motorcycles spotlight ────────────────────────────────────

function FeaturedSpotlight({
  listings,
  navigate,
}: {
  listings: PublicMotorcycleCard[];
  navigate: (r: WebsiteRoute) => void;
}) {
  const [rawIdx, setRawIdx] = useState(0);
const count = listings.length;

if (count === 0) return null;

const idx = Math.min(rawIdx, count - 1);
const bike = listings[idx];

if (!bike) return null;

const variants = Array.isArray(bike.variants) ? bike.variants : [];
// Select the lowest-priced variant for the featured spotlight.
// Select the lowest-priced variant for the featured spotlight.
const pricedVariants = variants
  .filter((variant) => variant.priceNpr != null)
  .sort((a, b) => Number(a.priceNpr) - Number(b.priceNpr));

const featuredVariant = pricedVariants[0] ?? variants[0] ?? null;

const priceValue = featuredVariant?.priceNpr ?? bike?.basePrice;

const priceDisplay =
  priceValue != null ? formatNpr(priceValue) : null;

const meta = [
  bike.brand ?? 'CFMOTO',
  bike.year ? `MY${bike.year}` : null,
]
  .filter(Boolean)
  .join(' · ');

  const step = (dir: 1 | -1) => setRawIdx((i) => (i + dir + count) % count);

  return (
    <section aria-labelledby="featured-motorcycles-title" className="bg-white py-14 md:py-20">
      <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
        <SectionHeader
          kicker="Showroom"
          title="Featured motorcycles"
          lede="Hand-picked models from our lineup at Buddha Chowk — priced, serviced and ready to ride."
          titleId="featured-motorcycles-title"
          actions={[
            { key: 'view-all', label: 'View all models', onSelect: () => navigate({ page: 'motorcycles' }) },
          ]}
        />

        <div className="mt-8 grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Photo panel */}
          <Reveal className="lg:col-span-7">
            <div className="group relative overflow-hidden rounded-xl border border-line bg-mist shadow-sm">
              <SafeImage
                key={bike.id}
                src={assetUrl(bike.images[0] ?? null)}
                alt={`${bike.model ?? 'Motorcycle'} — featured model`}
                className="kenburns-loop aspect-[16/11] w-full object-cover"
              />
              {count > 1 ? (
                <div className="absolute bottom-4 right-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => step(-1)}
                    aria-label="Previous featured motorcycle"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white/95 text-ink shadow-sm transition-colors hover:bg-accent-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
                  >
                    <ChevronLeft className="h-4.5 w-4.5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => step(1)}
                    aria-label="Next featured motorcycle"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white/95 text-ink shadow-sm transition-colors hover:bg-accent-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
                  >
                    <ChevronRight className="h-4.5 w-4.5" aria-hidden />
                  </button>
                </div>
              ) : null}
            </div>

            {/* Thumbnail rail */}
            {count > 1 ? (
              <div className="mt-4 flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {listings.map((l, i) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setRawIdx(i)}
                    aria-label={`Show featured ${l.model ?? 'motorcycle'}`}
                    aria-current={i === idx ? 'true' : undefined}
                    className={cn(
                      'h-20 w-28 shrink-0 overflow-hidden rounded-lg border-2 transition duration-200 outline-none focus-visible:ring-2 focus-visible:ring-accent-brand',
                      i === idx
                        ? 'border-accent-strong opacity-100 shadow-sm'
                        : 'border-line opacity-65 hover:opacity-100',
                    )}
                  >
                    <SafeImage src={assetUrl(l.images[0] ?? null)} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            ) : null}
          </Reveal>

          {/* Detail column */}
          <Reveal delay={100} className="flex flex-col lg:col-span-5">
            <p className="font-mono text-xs tracking-[0.3em] text-accent-strong uppercase">{meta}</p>
            <h3 className="mt-3 font-serif text-4xl font-bold tracking-tight text-ink md:text-5xl">
              <RouteLink
                route={{
                  page: 'motorcycle-detail',
                  slug: bike.id,
                  entitySlug: motorcycleEntitySlug(bike.brand, bike.model),
                }}
                className="hover:text-accent-strong"
              >
                {bike.model ?? 'CFMoto'}
              </RouteLink>
            </h3>
            {bike.tagline ? (
              <p className="mt-3 font-serif text-base italic leading-relaxed text-ink/65 md:text-lg">
                &ldquo;{bike.tagline}&rdquo;
              </p>
            ) : null}

            {/* Color swatches for quick visual reference */}
            {variants.filter((v) => v.colorHex).length > 0 ? (
              <div className="mt-5 flex items-center gap-2">
                {variants.filter((v) => v.colorHex).slice(0, 5).map((v) => (
                  <span
                    key={v.id}
                    title={v.color ?? v.name}
                    className="h-5 w-5 rounded-full border-2 border-line shadow-sm"
                    style={{ backgroundColor: v.colorHex! }}
                    aria-hidden
                  />
                ))}
                {variants.length > 5 ? (
                  <span className="font-mono text-xs text-ink/50">+{variants.length - 5} more</span>
                ) : null}
              </div>
            ) : null}

            <div className="mt-8 flex flex-wrap items-baseline gap-x-3 gap-y-1.5">
                <p className="font-mono text-2xl font-bold tracking-tight text-ink md:text-3xl">
                  {priceDisplay
                    ? pricedVariants.length > 1
                      ? `From ${priceDisplay}`
                      : priceDisplay
                    : 'Price on request'}
                </p>
              </div>

            {bike.highlights.length > 0 ? (
              <ul className="mt-7 space-y-3 border-t border-line pt-7">
                {bike.highlights.slice(0, 3).map((h, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-ink/75">
                    <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent-brand" />
                    {h}
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="mt-auto flex flex-wrap gap-3 pt-8">
              <Button
                asChild
                className="min-h-12 flex-1 bg-accent-brand px-7 text-ink hover:bg-accent-deep sm:flex-none"
              >
                <RouteLink
                  route={{
                    page: 'motorcycle-detail',
                    slug: bike.id,
                    entitySlug: motorcycleEntitySlug(bike.brand, bike.model),
                  }}
                >
                  View details
                </RouteLink>
              </Button>
              <Button
                asChild
                variant="outline"
                className="min-h-12 flex-1 border-ink/25 bg-transparent px-6 text-ink hover:border-ink hover:bg-ink hover:text-white sm:flex-none"
              >
                <RouteLink route={{ page: 'test-ride' }}>Book test ride</RouteLink>
              </Button>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

// ─── Catalog duo band (accessories · spare parts) ──────────────────────

function CatalogTile({
  kicker,
  title,
  blurb,
  image,
  imageAlt,
  ctaLabel,
  onSelect,
  dark = false,
}: {
  kicker: string;
  title: string;
  blurb: string;
  image: string | null;
  imageAlt: string;
  ctaLabel: string;
  onSelect: () => void;
  dark?: boolean;
}) {
  return (
    <div
      className={cn(
        'group relative h-full overflow-hidden rounded-2xl border shadow-sm transition-shadow duration-300 hover:shadow-lg',
        dark ? 'border-ink/40 bg-ink' : 'border-line bg-cloud',
      )}
    >
      <div className="grid md:grid-cols-2">
        <div className={cn('relative z-10 flex flex-col justify-center gap-3 p-7 md:p-10', dark ? 'text-white' : 'text-ink')}>
          <p
            className={cn(
              'font-mono text-[11px] uppercase tracking-[0.3em] md:text-xs',
              dark ? 'text-accent-brand' : 'text-accent-strong',
            )}
          >
            {kicker}
          </p>
          <h3 className="font-serif text-2xl font-bold tracking-tight md:text-3xl">{title}</h3>
          <p className={cn('max-w-xs text-sm leading-relaxed', dark ? 'text-white/70' : 'text-ink/65')}>
            {blurb}
          </p>
          <div className="mt-3">
            <Button
              onClick={onSelect}
              className={cn(
                'min-h-11 px-6 transition-transform duration-300 group-hover:-translate-y-0.5',
                dark ? 'bg-accent-brand text-ink hover:bg-accent-deep' : 'bg-ink text-white hover:bg-steel',
              )}
            >
              {ctaLabel}
            </Button>
          </div>
        </div>
        <div className="relative min-h-[200px] md:min-h-[340px]">
          <SafeImage
            src={image}
            alt={imageAlt}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
          />
          <div
            aria-hidden
            className={cn(
              'absolute inset-0',
              dark
                ? 'bg-gradient-to-r from-ink via-ink/45 to-transparent'
                : 'bg-gradient-to-r from-cloud via-cloud/30 to-transparent',
            )}
          />
        </div>
      </div>
    </div>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────

export function HomePage({
  home,
  loading,
  error,
  onRetry,
}: {
  home: PublicWebsiteHome | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const { navigate } = useApp();

  if (loading) return <HomeLoadingState />;
  if (error || !home) return <HomeErrorPanel message={error ?? 'No homepage content was returned.'} onRetry={onRetry} />;

  const banners = home.banners ?? [];
  const featuredMotorcycles = home.featuredMotorcycles ?? [];
  const featuredAccessories = home.featuredAccessories ?? [];
  const featuredSpareparts = home.featuredSpareparts ?? [];
  const sections = home.sections ?? [];
  // Combined gear grid for the homepage gear section
  const featuredProducts = [...featuredAccessories, ...featuredSpareparts];

  // Hero priority: staff banners → featured listings → neutral empty state.
  const heroSlides =
    banners.length > 0
      ? bannerSlides(banners, navigate)
      : featuredMotorcycles.length > 0
        ? listingSlides(featuredMotorcycles, navigate)
        : [];

  // Gear grid: staff-starred products from both accessory and spare part collections
  const gearGrid = featuredProducts.slice(0, 8);

  // Duo-band photography from staff-published featured products.
  const accPhoto =
    featuredAccessories.find((p) => p.images[0])?.images[0] ?? null;
  const partPhoto =
    featuredSpareparts.find((p) => p.images[0])?.images[0] ?? null;

  return (
    <>
      {/* ── Hero — staff banners, then featured listings ──────────────── */}
      {heroSlides.length > 0 ? (
        <PhotoSlideshow
          heightClass="h-[540px] md:h-[74vh] md:min-h-[540px]"
          label="Himalayan Auto highlights"
          slides={heroSlides}
        />
      ) : (
        <section className="flex min-h-[480px] items-center bg-ink md:min-h-[62vh]">
          <div className="mx-auto w-full max-w-7xl px-4 py-16 text-center md:px-6">
            <div className="flex justify-center">
              <BrandMark />
            </div>
            <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.3em] text-accent-brand md:text-xs">
              {home.settings?.tagline || ''}
            </p>
            <h1 className="mx-auto mt-4 max-w-2xl font-serif text-4xl font-bold text-white md:text-6xl">
              Explore the CFMoto lineup.
            </h1>
            <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-white/70">
              There are no current homepage highlights. Browse the published lineup or contact the showroom.
            </p>
            <Button
              onClick={() => navigate({ page: 'contact' })}
              className="mt-8 min-h-11 bg-accent-brand px-6 text-ink hover:bg-accent-deep"
            >
              Contact the showroom
            </Button>
          </div>
        </section>
      )}

      {/* ── Featured motorcycles — interactive spotlight ──────────────── */}
      {featuredMotorcycles.length > 0 ? (
        <FeaturedSpotlight listings={featuredMotorcycles} navigate={navigate} />
      ) : null}

      {/* ── Staff promotional sections (HOME page content) ────────────── */}
      {sections.length > 0 ? (
        <section className="border-t border-line bg-mist py-12 md:py-16" aria-label="Promotions">
          <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {sections.map((s, i) => (
                <Reveal key={s.id} delay={i * 70} className="h-full">
                  <PromoSectionCard section={s} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ── Featured gear & parts — clean product-card grid ───────────── */}
      {gearGrid.length > 0 ? (
        <section aria-labelledby="gear-parts-title" className="bg-page py-14 md:py-20">
          <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
            <SectionHeader
              kicker="Gear"
              title="Featured gear & parts"
              titleId="gear-parts-title"
              lede="Genuine helmets, riding gear and spares — stocked at the showroom and fitted by our technicians."
              actions={[
                { key: 'acc', label: 'Shop accessories', onSelect: () => navigate({ page: 'accessories' }) },
                { key: 'parts', label: 'Shop spare parts', onSelect: () => navigate({ page: 'parts' }) },
              ]}
            />
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {gearGrid.map((p, i) => (
                <Reveal key={p.id} delay={Math.min(i, 7) * 60} className="h-full">
                  <ProductCard
                    item={p}
                    onEnquire={(item) => navigate({ page: 'contact', productId: item.id })}
                  />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ── Catalog duo band — light accessories tile + cinematic parts tile ── */}
      {(accPhoto || partPhoto) ? (
        <section aria-label="Browse the catalogs" className="bg-white py-14 md:py-20">
          <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
            <div className="grid gap-5 md:grid-cols-2">
              <Reveal className="h-full">
                <CatalogTile
                  kicker="Gear up"
                  title="Accessories"
                  blurb="Helmets, gloves and touring essentials from the CFMoto genuine-accessories range."
                  image={assetUrl(accPhoto)}
                  imageAlt="Accessory available at the showroom"
                  ctaLabel="Shop accessories"
                  onSelect={() => navigate({ page: 'accessories' })}
                />
              </Reveal>
              <Reveal delay={90} className="h-full">
                <CatalogTile
                  kicker="Keep it original"
                  title="Spare parts"
                  blurb="Genuine CFMoto spare parts, kept on the shelf so your bike leaves the same week."
                  image={assetUrl(partPhoto)}
                  imageAlt="Spare part available at the showroom"
                  ctaLabel="Shop spare parts"
                  onSelect={() => navigate({ page: 'parts' })}
                  dark
                />
              </Reveal>
            </div>
          </div>
        </section>
      ) : null}

      {/* ── Locate us — full-bleed showroom photo ─────────────────────── */}
      <section
        aria-label="Locate us"
        className="group relative h-[500px] w-full overflow-hidden bg-ink md:h-[64vh] md:min-h-[500px]"
      >
        <div className="absolute inset-0 transition-transform duration-[1600ms] ease-out group-hover:scale-[1.045]">
          <SafeImage
            src="/images/showroom.png"
            alt={`${SHOWROOM.name} showroom`}
            className="kenburns-loop h-full w-full object-cover"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/45 to-ink/10" aria-hidden />
        <div className="absolute inset-0 bg-gradient-to-r from-ink/50 via-transparent to-transparent" aria-hidden />
        <div className="absolute inset-x-0 bottom-0">
          <div className="mx-auto w-full max-w-7xl px-4 pb-14 md:px-6 md:pb-16">
            <p className="border-l-2 border-accent-brand pl-3 font-mono text-[11px] uppercase tracking-[0.3em] text-white/90 md:text-xs">
              Locate us
            </p>
            <h2 className="mt-4 max-w-2xl font-serif text-3xl font-bold tracking-tight text-white md:text-5xl">
              {home.settings?.siteTitle || SHOWROOM.name}
            </h2>
            <ul className="mt-5 flex max-w-3xl flex-wrap items-center gap-x-6 gap-y-2 text-xs text-white/85 md:text-sm">
              {home.settings?.address ? (
                <li className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                  <span>{home.settings.address}</span>
                </li>
              ) : null}
              {home.settings?.phone ? (
                <li className="flex items-center gap-2">
                  <Phone className="h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                  <a
                    href={showroomPhoneHref(home.settings.phone) ?? undefined}
                    className="transition-colors hover:text-white hover:underline"
                  >
                    {home.settings.phone}
                  </a>
                </li>
              ) : null}
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              {home.settings?.phone ? (
                <Button asChild className="min-h-11 bg-accent-brand px-6 text-ink hover:bg-accent-deep">
                  <a href={showroomPhoneHref(home.settings.phone) ?? undefined}>
                    <Phone className="h-4 w-4" aria-hidden /> Call the showroom
                  </a>
                </Button>
              ) : null}
              {showroomMapUrl(home.settings?.address) ? (
                <Button
                  asChild
                  variant="outline"
                  className="min-h-11 border-white/40 bg-transparent px-6 text-white hover:border-white hover:bg-white/10 hover:text-white"
                >
                  <a href={showroomMapUrl(home.settings?.address) ?? undefined} target="_blank" rel="noreferrer">
                    Directions
                  </a>
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* ── Test ride band ───────────────────────────────────────────── */}
      <section className="bg-accent-brand">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-5 px-4 py-10 text-center md:flex-row md:px-6 md:py-12 md:text-left">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-ink/75">
              Free guided rides
            </p>
            <h2 className="mt-1.5 font-serif text-2xl font-bold tracking-tight text-ink md:text-3xl">
              Ride before you decide.
            </h2>
            <p className="mt-1 text-sm text-ink/85">Book a free CFMOTO test ride at Buddha Chowk, Pokhara.</p>
          </div>
          <Button
            onClick={() => navigate({ page: 'test-ride' })}
            className="min-h-12 shrink-0 bg-ink px-7 text-white shadow-sm hover:bg-steel"
          >
            Book a test ride
            <ArrowRight className="ml-1 h-4 w-4" aria-hidden />
          </Button>
        </div>
      </section>

      {/* ── About the dealership band ────────────────────────────────── */}
      <section className="border-t border-line bg-white py-10 text-ink md:py-12">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <div className="grid gap-6 text-sm leading-relaxed text-ink/65 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <h2 className="mb-1.5 text-xs font-bold uppercase tracking-[0.2em] text-ink/50">About Himalayan Auto Nexus</h2>
              <p>
                Himalayan Auto Nexus — also known as Himalayan Auto, Himalayan Nexus and Auto Nexus
                Pokhara — is the authorized CFMOTO motorcycle dealer at Buddha Chowk, Pokhara, Nepal.
                We are the CFMOTO showroom in Pokhara for Himalayan Auto Pokhara customers.
              </p>
            </div>
            <div>
              <h2 className="mb-1.5 text-xs font-bold uppercase tracking-[0.2em] text-ink/50">CFMOTO Bikes in Pokhara</h2>
              <p>
                Browse CFMOTO bikes in Pokhara at the Himalayan Auto Nexus showroom. We stock the
                latest CFMOTO motorcycle models in Nepal — street bikes, adventure bikes and sport
                bikes — with on-road pricing and immediate availability. CFMOTO dealer near me?
                We&apos;re at Buddha Chowk.
              </p>
            </div>
            <div>
              <h2 className="mb-1.5 text-xs font-bold uppercase tracking-[0.2em] text-ink/50">CFMOTO Accessories &amp; Parts Pokhara</h2>
              <p>
                Genuine CFMOTO spare parts and CFMOTO accessories are stocked at the showroom in
                Pokhara. Our factory-trained technicians handle all CFMOTO motorcycle servicing,
                maintenance and repairs across Gandaki Province.
              </p>
            </div>
            <div>
              <h2 className="mb-1.5 text-xs font-bold uppercase tracking-[0.2em] text-ink/50">CFMOTO Showroom Near Me</h2>
              <p>
                The Himalayan Auto Nexus CFMOTO showroom Pokhara is located at Buddha Chowk, Pokhara
                33700, Gandaki Province, Nepal. Call{' '}
                <a href="tel:+97761540788" className="font-medium text-accent-strong hover:underline">
                  +977-61-540788
                </a>{' '}
                to reach our sales team.
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

// ─── Staff promotional section card ────────────────────────────────────

function PromoSectionCard({ section }: { section: PublicSection }) {
  const { navigate } = useApp();
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white shadow-sm transition-shadow duration-300 hover:shadow-md">
      {section.imageUrl ? (
        <div className="overflow-hidden">
          <SafeImage
            src={assetUrl(section.imageUrl)}
            alt={section.title}
            className="aspect-[16/9] w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
          />
        </div>
      ) : null}
      <div className="flex flex-1 flex-col p-6">
        <h3 className="font-serif text-lg font-semibold text-ink">{section.title}</h3>
        {section.body ? (
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#56646D]">{section.body}</p>
        ) : null}
        {section.ctaLabel ? (
          <Button
            onClick={() => navigate(ctaRoute(section.ctaView))}
            variant="outline"
            className="mt-4 min-h-10 self-start border-line font-mono text-xs uppercase tracking-[0.18em]"
          >
            {section.ctaLabel}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
