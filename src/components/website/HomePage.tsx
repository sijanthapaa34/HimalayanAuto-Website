'use client';

// Public landing page — dark editorial layout driven entirely by staff-
// managed website content (Spring backend, GET /api/public/website/home):
//   • Hero SLIDESHOW — staff hero banners first; falls back to the featured
//     motorcycle listings, then to a static ink panel when nothing is live.
//   • "Featured motorcycles" — staff-starred listings (homepage grid).
//   • "Featured gear & parts" — staff-starred products strip.
//   • Promotional sections — HOME page content sections from Pages & Settings.
//   • Accessories & Spare parts showcases — category rows (live inventory).
//   • "Locate us" — full-bleed showroom photo with address/hours/phone CTAs.
//   • Accent test-ride band.
// No hardcoded inventory or copy; empty sections are hidden, not faked.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Package,
  Phone,
  TriangleAlert,
} from 'lucide-react';
import { publicService, websiteService } from '@/lib/backend/services';
import type {
  PublicBanner,
  PublicInventoryItem,
  PublicMotorcycleCard,
  PublicProductCard,
  PublicSection,
  PublicWebsiteHome,
} from '@/lib/backend/types';
import { assetUrl } from '@/lib/backend/client';
import { SHOWROOM } from '@/lib/site-identity';
import { useApp } from '@/components/providers/AppProvider';
import type { WebsiteRoute } from '@/lib/types';
import { BrandMark } from '@/components/brand/BrandMark';
import { SafeImage } from '@/components/SafeImage';
import { Reveal } from '@/components/website/Reveal';
import { MotorcycleListingCard } from '@/components/website/MotorcycleCard';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

// ─── Small helpers ─────────────────────────────────────────────────────

interface HomeErrorPanelProps {
  message: string;
  onRetry: () => void;
}

function HomeErrorPanel({ message, onRetry }: HomeErrorPanelProps) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-24">
      <div className="mx-auto flex max-w-md flex-col items-center rounded-lg border border-line bg-mist p-8 text-center">
        <TriangleAlert className="h-8 w-8 text-warn" aria-hidden />
        <h1 className="mt-3 font-serif text-xl font-semibold text-ink">We couldn&apos;t load the showroom</h1>
        <p className="mt-1 text-sm text-[#6f7578]">{message} — please check your connection and try again.</p>
        <Button
          onClick={onRetry}
          className="mt-5 min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep"
        >
          Try again
        </Button>
      </div>
    </div>
  );
}

function HomeLoadingState() {
  return (
    <div aria-hidden className="bg-ink">
      <Skeleton className="h-[540px] w-full rounded-none bg-white/10 md:h-[72vh] md:min-h-[540px]" />
      <div className="mx-auto w-full max-w-7xl px-4 py-12 md:px-6 md:py-16">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-80 rounded-lg bg-white/10" />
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

/** Distinct categories (slug → name + item count) in encounter order. */
function categoryRows(items: PublicInventoryItem[]): { slug: string; name: string; count: number }[] {
  const seen = new Map<string, { slug: string; name: string; count: number }>();
  for (const item of items) {
    if (!item.categorySlug) continue;
    const entry = seen.get(item.categorySlug);
    if (entry) entry.count += 1;
    else seen.set(item.categorySlug, { slug: item.categorySlug, name: item.categoryName ?? item.categorySlug, count: 1 });
  }
  return Array.from(seen.values());
}

// ─── Photo slideshow (hero) ────────────────────────────────────────────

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
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/45 to-ink/10" aria-hidden />
          <div className="absolute inset-x-0 bottom-0">
            <div className="mx-auto w-full max-w-7xl px-4 pb-16 md:px-6 md:pb-20">
              <p className="border-l-2 border-accent-brand pl-3 font-mono text-[11px] uppercase tracking-[0.3em] text-white/85 md:text-xs">
                {slide.kicker}
              </p>
              <h2 className="mt-3 max-w-2xl font-serif text-4xl font-bold text-white md:text-6xl">
                {slide.title}
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/85 line-clamp-3 md:text-base">
                {slide.blurb}
              </p>
              {slide.actions && slide.actions.length > 0 ? (
                <div className="mt-5 flex flex-wrap gap-3">
                  {slide.actions.map((action) =>
                    action.variant === 'outline' ? (
                      <Button
                        key={action.label}
                        variant="outline"
                        onClick={action.onSelect}
                        className="min-h-11 border-white/40 bg-transparent px-6 text-white hover:bg-white/10 hover:text-white"
                      >
                        {action.label}
                      </Button>
                    ) : (
                      <Button
                        key={action.label}
                        onClick={action.onSelect}
                        className="min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep"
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
          <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2" role="tablist" aria-label="Choose slide">
            {slides.map((slide, i) => (
              <button
                key={slide.key}
                type="button"
                role="tab"
                aria-selected={i === active}
                aria-label={`Go to slide ${i + 1} — ${slide.title}`}
                onClick={() => setActive(i)}
                className={`h-2.5 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-1 focus-visible:ring-offset-ink ${
                  i === active ? 'w-7 bg-accent-brand' : 'w-2.5 bg-white/50 hover:bg-white/80'
                }`}
              />
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}

// ─── RE-style section bar (dark strip above each major section) ────────

interface BarItem {
  key: string;
  label: string;
  accent?: boolean;
  onSelect: () => void;
}

function SectionBar({
  kicker,
  title,
  items = [],
  ariaLabel,
}: {
  kicker?: string;
  title: string;
  items?: BarItem[];
  ariaLabel: string;
}) {
  return (
    <nav aria-label={ariaLabel} className="bg-ink text-white">
      <div className="mx-auto flex w-full max-w-7xl items-center gap-x-5 px-4 py-4 md:gap-x-7 md:px-6 md:py-5">
        <div className="shrink-0">
          {kicker ? (
            <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent-brand">{kicker}</p>
          ) : null}
          <h2 className="font-mono text-lg font-bold uppercase tracking-[0.12em] md:text-xl">{title}</h2>
        </div>
        {items.length > 0 ? (
          <ul className="flex min-w-0 flex-1 items-center justify-end gap-x-5 overflow-x-auto py-1 [scrollbar-width:none] md:gap-x-7 [&::-webkit-scrollbar]:hidden">
            {items.map((item, i) => (
              <li key={item.key} className="flex shrink-0 items-center gap-x-5 md:gap-x-7">
                {i > 0 ? <span aria-hidden className="h-4 w-px shrink-0 bg-white/25" /> : null}
                <button
                  type="button"
                  onClick={item.onSelect}
                  aria-current={item.accent ? 'true' : undefined}
                  className={`whitespace-nowrap rounded-sm font-mono text-xs uppercase tracking-[0.18em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand md:text-sm ${
                    item.accent ? 'font-semibold text-accent-brand' : 'text-white/80 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </nav>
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
    return {
      key: b.id,
      image: b.imageUrl,
      kicker: SHOWROOM.tagline,
      title: b.title,
      blurb: b.subtitle ?? 'Visit us at Buddha Chowk, Pokhara.',
      actions: action ? [action] : undefined,
    };
  });
}

function listingSlides(listings: PublicMotorcycleCard[], navigate: (r: WebsiteRoute) => void): Slide[] {
  return listings.slice(0, 5).map((l) => ({
    key: l.id,
    image: l.images[0] ?? null,
    kicker: `${l.brand ?? 'CFMoto'} · ${l.year ?? ''}`.trim(),
    title: l.model ?? 'CFMoto',
    blurb: l.tagline ?? 'Book a test ride at Buddha Chowk, Pokhara.',
    actions: [
      { label: 'Explore the lineup', onSelect: () => navigate({ page: 'motorcycles' }) },
      { label: 'Book test ride', onSelect: () => navigate({ page: 'test-ride' }), variant: 'outline' as const },
    ],
  }));
}

// ─── Featured products strip ───────────────────────────────────────────

function FeaturedProductCard({ product, onOpen }: { product: PublicProductCard; onOpen: () => void }) {
  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`View ${product.name}`}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      className="group flex cursor-pointer flex-col overflow-hidden rounded-lg border border-line bg-white transition duration-200 hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2"
    >
      <div className="overflow-hidden">
        <SafeImage
          src={assetUrl(product.images[0] ?? null)}
          alt={product.name}
          className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#6f7578]">
          {product.itemType === 'SPARE_PART' ? 'Spare part' : 'Accessory'}
          {product.brand ? ` · ${product.brand}` : ''}
        </span>
        <h3 className="line-clamp-2 font-serif text-base font-semibold text-ink">{product.name}</h3>
        <p className="font-mono text-sm font-semibold text-ink">
          {product.price !== null ? formatNprSafe(product.price) : 'Price on request'}
        </p>
        <span
          className={`mt-auto text-xs ${product.inStock ? 'text-emerald-700' : 'text-warn'}`}
        >
          {product.inStock ? 'In stock' : 'Out of stock'}
        </span>
      </div>
    </article>
  );
}

function formatNprSafe(amount: number): string {
  return 'Rs. ' + amount.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

// ─── Page ──────────────────────────────────────────────────────────────

export function HomePage() {
  const { navigate } = useApp();
  const [home, setHome] = useState<PublicWebsiteHome | null>(null);
  const [accessories, setAccessories] = useState<PublicInventoryItem[]>([]);
  const [parts, setParts] = useState<PublicInventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [h, a, p] = await Promise.all([
        websiteService.home(),
        publicService.accessories().catch(() => [] as PublicInventoryItem[]),
        publicService.spares().catch(() => [] as PublicInventoryItem[]),
      ]);
      setHome(h);
      setAccessories(Array.isArray(a) ? a : []);
      setParts(Array.isArray(p) ? p : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load content.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, retry]);

  const accessoryCategories = useMemo(() => categoryRows(accessories), [accessories]);
  const partCategories = useMemo(() => categoryRows(parts), [parts]);

  if (loading) return <HomeLoadingState />;
  if (error || !home) return <HomeErrorPanel message={error ?? 'No content.'} onRetry={() => setRetry((r) => r + 1)} />;

  const banners = home.banners ?? [];
  const featuredMotorcycles = home.featuredMotorcycles ?? [];
  const featuredProducts = home.featuredProducts ?? [];
  const sections = home.sections ?? [];

  // Hero priority: staff banners → featured listings → static ink panel.
  const heroSlides =
    banners.length > 0
      ? bannerSlides(banners, navigate)
      : featuredMotorcycles.length > 0
        ? listingSlides(featuredMotorcycles, navigate)
        : [];

  return (
    <>
      {/* ── Hero — staff banners, then featured listings ──────────────── */}
      {heroSlides.length > 0 ? (
        <PhotoSlideshow
          heightClass="h-[540px] md:h-[72vh] md:min-h-[540px]"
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
              {home.settings?.tagline || SHOWROOM.tagline}
            </p>
            <h1 className="mx-auto mt-4 max-w-2xl font-serif text-4xl font-bold text-white md:text-6xl">
              The CFMoto lineup is being updated.
            </h1>
            <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-white/70">
              Fresh stock is on its way to Buddha Chowk — talk to the team and we will find the right ride for you.
            </p>
            <Button
              onClick={() => navigate({ page: 'contact' })}
              className="mt-8 min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep"
            >
              Contact the showroom
            </Button>
          </div>
        </section>
      )}

      {/* ── Featured motorcycles (staff-starred listings) ─────────────── */}
      {featuredMotorcycles.length > 0 ? (
        <>
          <SectionBar
            ariaLabel="Featured motorcycles"
            kicker="Showroom"
            title="Featured motorcycles"
            items={[
              {
                key: 'view-all',
                label: 'View all',
                accent: true,
                onSelect: () => navigate({ page: 'motorcycles' }),
              },
            ]}
          />
          <section className="bg-white py-12 md:py-16">
            <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {featuredMotorcycles.map((l) => (
                  <Reveal key={l.id}>
                    <MotorcycleListingCard listing={l} />
                  </Reveal>
                ))}
              </div>
              <div className="mt-10 text-center">
                <Button
                  onClick={() => navigate({ page: 'motorcycles' })}
                  variant="outline"
                  className="min-h-11 border-line px-8 font-mono text-xs uppercase tracking-[0.2em]"
                >
                  View all models
                </Button>
              </div>
            </div>
          </section>
        </>
      ) : null}

      {/* ── Staff promotional sections (HOME page content) ────────────── */}
      {sections.length > 0 ? (
        <section className="border-t border-line bg-mist py-12 md:py-16" aria-label="Promotions">
          <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {sections.map((s, i) => (
                <Reveal key={s.id} delay={i * 70}>
                  <PromoSectionCard section={s} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ── Featured gear & parts (staff-starred products) ────────────── */}
      {featuredProducts.length > 0 ? (
        <>
          <SectionBar
            ariaLabel="Featured gear and parts"
            kicker="Gear"
            title="Featured gear & parts"
            items={[
              {
                key: 'all-accessories',
                label: 'Accessories',
                accent: true,
                onSelect: () => navigate({ page: 'accessories' }),
              },
              {
                key: 'all-parts',
                label: 'Spare parts',
                onSelect: () => navigate({ page: 'parts' }),
              },
            ]}
          />
          <section className="bg-white py-12 md:py-16">
            <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {featuredProducts.slice(0, 8).map((p) => (
                  <Reveal key={p.id}>
                    <FeaturedProductCard
                      product={p}
                      onOpen={() => navigate(p.itemType === 'SPARE_PART' ? { page: 'parts' } : { page: 'accessories' })}
                    />
                  </Reveal>
                ))}
              </div>
            </div>
          </section>
        </>
      ) : null}

      {/* ── Accessories & spare parts showcases ───────────────────────── */}
      {accessoryCategories.length > 0 ? (
        <>
          <SectionBar
            ariaLabel="Accessories"
            kicker="Gear"
            title="Accessories"
            items={[
              {
                key: 'all-accessories',
                label: 'Browse all',
                accent: true,
                onSelect: () => navigate({ page: 'accessories' }),
              },
            ]}
          />
          <section className="bg-white py-12 md:py-16">
            <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
              <Reveal>
                <CategoryPanel
                  kindLabel="Accessories"
                  rows={accessoryCategories}
                  page="accessories"
                />
              </Reveal>
            </div>
          </section>
        </>
      ) : null}

      {partCategories.length > 0 ? (
        <>
          <SectionBar
            ariaLabel="Spare parts"
            kicker="Service"
            title="Spare parts"
            items={[
              {
                key: 'all-parts',
                label: 'Browse all',
                accent: true,
                onSelect: () => navigate({ page: 'parts' }),
              },
            ]}
          />
          <section className="bg-white py-12 md:py-16">
            <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
              <Reveal>
                <CategoryPanel kindLabel="Spare parts" rows={partCategories} page="parts" />
              </Reveal>
            </div>
          </section>
        </>
      ) : null}

      {/* ── Locate us — full-bleed showroom photo ─────────────────────── */}
      <section
        aria-label="Locate us"
        className="group relative h-[500px] w-full overflow-hidden bg-ink md:h-[64vh] md:min-h-[500px]"
      >
        <div className="absolute inset-0 transition-transform duration-[1600ms] ease-out group-hover:scale-[1.045]">
          <SafeImage
            src="/images/showroom.png"
            alt={`${SHOWROOM.name} — the showroom at ${SHOWROOM.address}`}
            className="kenburns-loop h-full w-full object-cover"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/45 to-ink/10" aria-hidden />
        <div className="absolute inset-x-0 bottom-0">
          <div className="mx-auto w-full max-w-7xl px-4 pb-14 md:px-6 md:pb-16">
            <p className="border-l-2 border-accent-brand pl-3 font-mono text-[11px] uppercase tracking-[0.3em] text-white/85 md:text-xs">
              Locate us
            </p>
            <h2 className="mt-3 max-w-2xl font-serif text-3xl font-bold text-white md:text-5xl">
              {home.settings?.siteTitle || SHOWROOM.name}
            </h2>
            <ul className="mt-4 flex max-w-3xl flex-wrap items-center gap-x-6 gap-y-2 text-xs text-white/85 md:text-sm">
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                <span>{home.settings?.address || SHOWROOM.address}</span>
              </li>
              <li className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                <span>{SHOWROOM.hours}</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                <a
                  href={`tel:${(home.settings?.phone || SHOWROOM.phone).replace(/[^+\d]/g, '')}`}
                  className="transition-colors hover:text-white hover:underline"
                >
                  {home.settings?.phone || SHOWROOM.phone}
                </a>
              </li>
            </ul>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button
                asChild
                className="min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep"
              >
                <a href={`tel:${(home.settings?.phone || SHOWROOM.phone).replace(/[^+\d]/g, '')}`}>
                  <Phone className="h-4 w-4" aria-hidden /> Call the showroom
                </a>
              </Button>
              <Button
                asChild
                variant="outline"
                className="min-h-11 border-white/40 bg-transparent px-6 text-white hover:bg-white/10 hover:text-white"
              >
                <a href={SHOWROOM.mapUrl} target="_blank" rel="noreferrer">
                  Directions
                </a>
              </Button>
            </div>
          </div>
        </div>
      </section>
      <SectionBar
        ariaLabel="Locate us"
        kicker="Find us"
        title="Locate us"
        items={[
          {
            key: 'locate-showroom',
            label: 'Open in maps',
            accent: true,
            onSelect: () => window.open(SHOWROOM.mapUrl, '_blank', 'noopener,noreferrer'),
          },
        ]}
      />

      {/* ── Test ride band ───────────────────────────────────────────── */}
      <section className="bg-accent-brand">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-4 px-4 py-10 text-center md:flex-row md:px-6 md:text-left">
          <div>
            <h2 className="font-serif text-2xl font-bold text-white md:text-3xl">Ride before you decide.</h2>
            <p className="mt-1 text-sm text-white/85">Book a free test ride at Buddha Chowk.</p>
          </div>
          <Button
            onClick={() => navigate({ page: 'test-ride' })}
            className="min-h-11 shrink-0 bg-white px-6 text-ink hover:bg-mist"
          >
            Book a test ride
          </Button>
        </div>
      </section>
    </>
  );
}

// ─── Staff promotional section card ────────────────────────────────────

function PromoSectionCard({ section }: { section: PublicSection }) {
  const { navigate } = useApp();
  return (
    <div className="flex h-full flex-col rounded-lg border border-line bg-white p-6">
      {section.imageUrl ? (
        <div className="-mx-6 -mt-6 mb-5 overflow-hidden rounded-t-lg">
          <SafeImage
            src={assetUrl(section.imageUrl)}
            alt={section.title}
            className="aspect-[16/9] w-full object-cover"
          />
        </div>
      ) : null}
      <h3 className="font-serif text-lg font-semibold text-ink">{section.title}</h3>
      {section.body ? (
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#4c5559]">{section.body}</p>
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
  );
}

// ─── Category showcase panel (steel gradient, no images guaranteed) ────

function CategoryPanel({
  kindLabel,
  rows,
  page,
}: {
  kindLabel: string;
  rows: { slug: string; name: string; count: number }[];
  page: 'accessories' | 'parts';
}) {
  const { navigate } = useApp();
  return (
    <div className="overflow-hidden rounded-lg bg-gradient-to-br from-steel via-[#24313a] to-ink">
      <p className="flex items-center gap-2 border-b border-white/10 px-5 py-4 font-mono text-[10px] uppercase tracking-[0.3em] text-white/45 md:px-8">
        <Package className="h-3.5 w-3.5" aria-hidden />
        {kindLabel} · {rows.length} categor{rows.length === 1 ? 'y' : 'ies'}
      </p>
      <ul className="divide-y divide-white/10">
        {rows.map((row) => (
          <li key={row.slug}>
            <button
              type="button"
              onClick={() => navigate({ page, category: row.slug })}
              className="group flex w-full flex-wrap items-center justify-between gap-3 px-5 py-5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-brand md:px-8"
            >
              <span className="font-mono text-sm uppercase tracking-[0.2em] text-white/85 transition-colors group-hover:text-accent-brand">
                {row.name}
              </span>
              <span className="flex items-center gap-4">
                <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-white/45">
                  {row.count} item{row.count === 1 ? '' : 's'}
                </span>
                <span className="flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.18em] text-accent-brand">
                  Explore
                  <ChevronRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
