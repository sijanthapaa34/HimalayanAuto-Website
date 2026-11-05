'use client';

// Public landing page, modelled on the Royal Enfield style:
//   • Full-bleed hero SLIDESHOW of the models themselves (photo + model name +
//     short description per slide), auto-advancing with arrows/dots/swipe.
//   • RE-style dark SECTION BARS below Events / Featured / Accessories /
//     Spare parts — bold section name on the left, that section's items in
//     columns separated by thin dividers (event names / bike name / categories).
//   • EVENTS rendered as a full-bleed slideshow of huge event photos
//     (dashboard-managed); picking a name in the bar jumps to that slide.
//   • Photos are alive: a slow Ken Burns pan/zoom on every active slide and
//     a gentle zoom-in while hovering.
//   • The featured "showpiece" bike is a single full-bleed photo — no detail
//     grid on the home page.
//   • Accessories & spare parts as category slideshows (same style as
//     events): one slide per category — a single photo, the category's
//     items as description, and an Explore button that opens the listing
//     pre-filtered to that category.
//   • "Locate us" — full-bleed showroom photo with the same overlay caption
//     language (mono kicker, serif title, accent CTAs) and a section bar
//     below, so it reads as one continuous page.
// Everything is driven by the central database / dashboard content — no
// hardcoded inventory or copy.

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  MessageCircle,
  Phone,
  TriangleAlert,
} from 'lucide-react';
import { apiGet } from '@/lib/client-api';
import type { PublicMotorcycle, PublicProduct, SiteContentMap } from '@/lib/types';
import { useApp } from '@/components/providers/AppProvider';
import { SafeImage } from '@/components/SafeImage';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CATEGORY_LABELS } from '@/lib/public-status';

// ─── Small helpers ─────────────────────────────────────────────────────

/** First paragraph of a description, trimmed to a teaser length. */
function shortBlurb(text: string, max = 150): string {
  const first = text
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)[0] ?? '';
  if (first.length <= max) return first;
  const cut = first.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 60))}…`;
}

function HomeErrorPanel({ message, onRetry }: { message: string; onRetry: () => void }) {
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
    <div aria-hidden>
      <Skeleton className="h-[540px] w-full rounded-none md:h-[72vh] md:min-h-[540px]" />
      <Skeleton className="h-[500px] w-full rounded-none md:h-[64vh] md:min-h-[500px]" />
      <Skeleton className="h-[480px] w-full rounded-none md:h-[62vh] md:min-h-[480px]" />
      <Skeleton className="h-[500px] w-full rounded-none md:h-[64vh] md:min-h-[500px]" />
      <Skeleton className="h-[500px] w-full rounded-none md:h-[64vh] md:min-h-[500px]" />
    </div>
  );
}

// ─── Photo slideshow (shared by the hero and the events section) ──────

interface Slide {
  key: string;
  image: string;
  kicker: string;
  title: string;
  blurb: string;
  location?: string;
  action?: { label: string; onSelect: () => void };
}

function PhotoSlideshow({
  slides,
  heightClass,
  label,
  activeIndex,
  onActiveChange,
}: {
  slides: Slide[];
  heightClass: string;
  label: string;
  /** When provided together with onActiveChange, the selected slide is
      controlled from outside (e.g. the Events bar above the slideshow). */
  activeIndex?: number;
  onActiveChange?: (index: number) => void;
}) {
  const [internalActive, setInternalActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const count = slides.length;

  const controlled = activeIndex !== undefined && onActiveChange !== undefined;
  const active = controlled ? (activeIndex as number) : internalActive;

  const setActive = useCallback(
    (update: (prev: number) => number) => {
      if (controlled) onActiveChange?.(update(activeIndex as number));
      else setInternalActive(update);
    },
    [controlled, onActiveChange, activeIndex],
  );

  const go = useCallback(
    (dir: 1 | -1) => setActive((a) => (a + dir + count) % count),
    [setActive, count],
  );

  // Auto-advance every 6s. The timer restarts whenever `active` changes
  // (arrows / dots / auto), so a manual navigation always gets a full 6s
  // before the next auto-advance. Hover / focus pauses it.
  useEffect(() => {
    if (paused || count <= 1) return;
    const timer = setInterval(() => setActive((a) => (a + 1) % count), 6000);
    return () => clearInterval(timer);
  }, [paused, count, active, setActive]);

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
              {slide.location ? (
                <p className="mt-2.5 flex items-center gap-1.5 text-xs text-white/80 md:text-sm">
                  <MapPin className="h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                  {slide.location}
                </p>
              ) : null}
              {slide.action ? (
                <Button
                  onClick={slide.action.onSelect}
                  className="mt-5 min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep"
                >
                  {slide.action.label}
                </Button>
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
                onClick={() => setActive(() => i)}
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
  title,
  items = [],
  ariaLabel,
}: {
  title: string;
  items?: BarItem[];
  ariaLabel: string;
}) {
  return (
    <nav aria-label={ariaLabel} className="bg-ink text-white">
      <div className="mx-auto flex w-full max-w-7xl items-center gap-x-5 px-4 py-4 md:gap-x-7 md:px-6 md:py-5">
        <h2 className="shrink-0 font-serif text-xl font-bold md:text-2xl">{title}</h2>
        {items.length > 0 ? (
          <ul className="flex min-w-0 flex-1 items-center gap-x-5 overflow-x-auto py-1 [scrollbar-width:none] md:gap-x-7 [&::-webkit-scrollbar]:hidden">
            {items.map((item, i) => (
              <li key={item.key} className="flex shrink-0 items-center gap-x-5 md:gap-x-7">
                {i > 0 ? <span aria-hidden className="h-4 w-px shrink-0 bg-white/25" /> : null}
                <button
                  type="button"
                  onClick={item.onSelect}
                  aria-current={item.accent ? 'true' : undefined}
                  className={`whitespace-nowrap rounded-sm text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand md:text-base ${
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

// ─── Page ──────────────────────────────────────────────────────────────

export function HomePage({ content }: { content: SiteContentMap }) {
  const { navigate } = useApp();
  const [bikes, setBikes] = useState<PublicMotorcycle[]>([]);
  const [accessories, setAccessories] = useState<PublicProduct[]>([]);
  const [parts, setParts] = useState<PublicProduct[]>([]);
  const [activeEvent, setActiveEvent] = useState(0);
  const [activeAccessory, setActiveAccessory] = useState(0);
  const [activePart, setActivePart] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [m, a, p] = await Promise.all([
        apiGet<{ motorcycles: PublicMotorcycle[] }>('/api/public/motorcycles'),
        apiGet<{ products: PublicProduct[] }>('/api/public/products?kind=ACCESSORY'),
        apiGet<{ products: PublicProduct[] }>('/api/public/products?kind=PART'),
      ]);
      setBikes(m.motorcycles ?? []);
      setAccessories(a.products ?? []);
      setParts(p.products ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load content.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <HomeLoadingState />;
  if (error) return <HomeErrorPanel message={error} onRetry={() => void load()} />;

  // Hero slideshow: the bikes themselves are the slides (featured first).
  const featuredFlagged = bikes.filter((b) => b.featured);
  const slideBikes = [...featuredFlagged, ...bikes.filter((b) => !b.featured)].slice(0, 5);
  const slides: Slide[] =
    slideBikes.length > 0
      ? slideBikes.map((b) => ({
          key: b.id,
          image: b.images[0] ?? '',
          kicker: `${CATEGORY_LABELS[b.category] ?? b.category} · ${b.year}`,
          title: `${b.brand} ${b.name}`,
          blurb: shortBlurb(b.description),
        }))
      : [
          {
            key: 'fallback',
            image: content.hero_image ?? '',
            kicker: content.hero_kicker ?? '',
            title: content.hero_title ?? '',
            blurb: content.hero_subtitle ?? '',
          },
        ];

  // One showpiece bike — no full detail grid on the home page.
  const showpiece = featuredFlagged[0] ?? bikes[0];
  const showpieceLabel = showpiece ? `${showpiece.brand} ${showpiece.name}` : '';

  // Dashboard-managed events (slots 1–3, rendered only when filled in).
  const events = [1, 2, 3]
    .map((n) => ({
      title: content[`event${n}_title`] ?? '',
      date: content[`event${n}_date`] ?? '',
      location: content[`event${n}_location`] ?? '',
      text: content[`event${n}_text`] ?? '',
      image: content[`event${n}_image`] ?? '',
    }))
    .filter((e) => e.title.trim() !== '');

  const waNumber = (content.showroom_whatsapp ?? '').replace(/[^\d]/g, '');

  // Gear categories (accessories / spare parts): one slide per category —
  // a single photo, the category's items as description, and an Explore
  // button that opens the listing pre-filtered to that category.
  const gearSlides = (
    products: PublicProduct[],
    page: 'accessories' | 'parts',
    fallbackImage: string,
  ): Slide[] =>
    Array.from(new Set(products.map((p) => p.category))).map((cat, i) => {
      const inCat = products.filter((p) => p.category === cat);
      return {
        key: `${page}-cat-${i}`,
        image: inCat.find((p) => p.image)?.image || fallbackImage,
        kicker: `${inCat.length} ${inCat.length === 1 ? 'item' : 'items'}`,
        title: cat,
        blurb: inCat.map((p) => p.name).join(' · '),
        action: {
          label: page === 'accessories' ? 'Explore accessories' : 'Explore spare parts',
          onSelect: () => navigate({ page, category: cat }),
        },
      };
    });

  const accessorySlides = gearSlides(accessories, 'accessories', '/images/helmet.png');
  const partSlides = gearSlides(parts, 'parts', '/images/brakepad.png');

  return (
    <>
      {/* ── Hero slideshow (the models themselves) ───────────────────── */}
      <PhotoSlideshow
        slides={slides}
        heightClass="h-[540px] md:h-[72vh] md:min-h-[540px]"
        label="CFMoto model slideshow"
      />

      {/* ── Events — huge-photo slideshow, section bar below ─────────── */}
      {events.length > 0 ? (
        <>
          <PhotoSlideshow
            slides={events.map((ev, i) => ({
              key: `event-${i}`,
              image: ev.image || '/images/showroom.png',
              kicker: ev.date || 'Event',
              title: ev.title,
              blurb: ev.text,
              location: ev.location || undefined,
            }))}
            heightClass="h-[500px] md:h-[64vh] md:min-h-[500px]"
            label="Showroom events slideshow"
            activeIndex={Math.min(activeEvent, events.length - 1)}
            onActiveChange={setActiveEvent}
          />
          <SectionBar
            ariaLabel="Events"
            title="Events"
            items={events.map((ev, i) => ({
              key: `event-nav-${i}`,
              label: ev.title,
              accent: i === activeEvent,
              onSelect: () => setActiveEvent(i),
            }))}
          />
        </>
      ) : null}

      {/* ── Featured motorcycle — full-bleed photo, section bar below ─── */}
      {showpiece ? (
        <>
          <section
            aria-label="Featured motorcycle"
            className="group relative h-[480px] w-full overflow-hidden bg-ink md:h-[62vh] md:min-h-[480px]"
          >
            <div className="absolute inset-0 transition-transform duration-[1600ms] ease-out group-hover:scale-[1.045]">
              <SafeImage
                src={showpiece.images[0]}
                alt={`${showpieceLabel} — the current showpiece at Himalayan Auto Nexus`}
                className="kenburns-loop h-full w-full object-cover"
              />
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/35 to-ink/5" aria-hidden />
            <div className="absolute inset-x-0 bottom-0">
              <div className="mx-auto w-full max-w-7xl px-4 pb-12 md:px-6 md:pb-16">
                <p className="border-l-2 border-accent-brand pl-3 font-mono text-[11px] uppercase tracking-[0.3em] text-white/85 md:text-xs">
                  Featured · {showpieceLabel}
                </p>
                <Button
                  onClick={() => navigate({ page: 'motorcycles' })}
                  className="mt-5 min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep"
                >
                  Explore models
                </Button>
              </div>
            </div>
          </section>
          <SectionBar
            ariaLabel="Featured"
            title="Featured"
            items={[
              {
                key: 'featured-nav',
                label: showpieceLabel,
                accent: true,
                onSelect: () => navigate({ page: 'motorcycle-detail', slug: showpiece.slug }),
              },
            ]}
          />
        </>
      ) : null}

      {/* ── Accessories — category slideshow, section bar below ──────── */}
      {accessorySlides.length > 0 ? (
        <>
          <PhotoSlideshow
            slides={accessorySlides}
            heightClass="h-[500px] md:h-[64vh] md:min-h-[500px]"
            label="Accessories category slideshow"
            activeIndex={Math.min(activeAccessory, accessorySlides.length - 1)}
            onActiveChange={setActiveAccessory}
          />
          <SectionBar
            ariaLabel="Accessories"
            title="Accessories"
            items={accessorySlides.map((s, i) => ({
              key: s.key,
              label: s.title,
              accent: i === activeAccessory,
              onSelect: () => setActiveAccessory(i),
            }))}
          />
        </>
      ) : null}

      {/* ── Spare parts — category slideshow, section bar below ──────── */}
      {partSlides.length > 0 ? (
        <>
          <PhotoSlideshow
            slides={partSlides}
            heightClass="h-[500px] md:h-[64vh] md:min-h-[500px]"
            label="Spare parts category slideshow"
            activeIndex={Math.min(activePart, partSlides.length - 1)}
            onActiveChange={setActivePart}
          />
          <SectionBar
            ariaLabel="Spare parts"
            title="Spare parts"
            items={partSlides.map((s, i) => ({
              key: s.key,
              label: s.title,
              accent: i === activePart,
              onSelect: () => setActivePart(i),
            }))}
          />
        </>
      ) : null}

      {/* ── Locate us — full-bleed photo + overlay caption, bar below ── */}
      <section
        aria-label="Locate us"
        className="group relative h-[500px] w-full overflow-hidden bg-ink md:h-[64vh] md:min-h-[500px]"
      >
        <div className="absolute inset-0 transition-transform duration-[1600ms] ease-out group-hover:scale-[1.045]">
          <SafeImage
            src="/images/showroom.png"
            alt={`${content.showroom_name} — the showroom at ${content.showroom_address}`}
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
              {content.showroom_name}
            </h2>
            <ul className="mt-4 flex max-w-3xl flex-wrap items-center gap-x-6 gap-y-2 text-xs text-white/85 md:text-sm">
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                <span>{content.showroom_address}</span>
              </li>
              <li className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                <span>{content.showroom_hours}</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                <a
                  href={`tel:${(content.showroom_phone ?? '').replace(/\s+/g, '')}`}
                  className="transition-colors hover:text-white hover:underline"
                >
                  {content.showroom_phone}
                </a>
              </li>
            </ul>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button
                asChild
                className="min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep"
              >
                <a href={`https://wa.me/${waNumber}`} target="_blank" rel="noreferrer">
                  <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp us
                </a>
              </Button>
              <Button
                asChild
                variant="outline"
                className="min-h-11 border-white/40 bg-transparent px-6 text-white hover:bg-white/10 hover:text-white"
              >
                <a href={content.showroom_map_url} target="_blank" rel="noreferrer">
                  Get directions
                </a>
              </Button>
            </div>
          </div>
        </div>
      </section>
      <SectionBar
        ariaLabel="Locate us"
        title="Locate us"
        items={[
          {
            key: 'locate-showroom',
            label: content.showroom_name,
            accent: true,
            onSelect: () => window.open(content.showroom_map_url, '_blank', 'noopener,noreferrer'),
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
