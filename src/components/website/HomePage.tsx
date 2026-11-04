'use client';

// Public landing page, modelled on the Royal Enfield style:
//   • Full-bleed hero SLIDESHOW of the models themselves (photo + model name +
//     short description per slide), auto-advancing with arrows/dots/swipe.
//   • Explore / Book-a-test-ride CTAs sit BELOW the photo area, not on it.
//   • Events band (dashboard-managed) → featured "showpiece" bike showcase.
//   • Accessories & spare parts as long horizontal bands.
//   • "Locate us" dark band for the Buddha Chowk showroom.
// Everything is driven by the central database / dashboard content — no
// hardcoded inventory or copy.

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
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
import { AvailabilityBadge } from '@/components/status-badges';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatNpr } from '@/lib/format';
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

function SectionHeader({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div>
      <p className="font-mono text-xs uppercase tracking-[0.25em] text-accent-brand">{kicker}</p>
      <h2 className="mt-2 font-serif text-2xl font-bold text-ink md:text-3xl">{title}</h2>
      <div className="mt-3 h-0.5 w-12 rounded-full bg-accent-brand" aria-hidden />
    </div>
  );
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
      <Skeleton className="h-[520px] w-full rounded-none md:h-[68vh]" />
      <div className="mx-auto w-full max-w-7xl space-y-14 px-4 py-14 md:px-6 md:py-20">
        <div className="grid gap-6 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-64 rounded-lg" />
          ))}
        </div>
        <div className="grid items-center gap-8 md:grid-cols-2">
          <Skeleton className="aspect-[4/3] w-full rounded-lg" />
          <div className="space-y-4">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-10 w-72" />
            <Skeleton className="h-24 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Hero slideshow ────────────────────────────────────────────────────

interface HeroSlide {
  key: string;
  image: string;
  kicker: string;
  title: string;
  blurb: string;
}

function HeroSlideshow({ slides }: { slides: HeroSlide[] }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const count = slides.length;

  const go = useCallback(
    (dir: 1 | -1) => setActive((a) => (a + dir + count) % count),
    [count],
  );

  // Auto-advance every 6s unless the visitor is hovering / focusing it.
  useEffect(() => {
    if (paused || count <= 1) return;
    const timer = setInterval(() => setActive((a) => (a + 1) % count), 6000);
    return () => clearInterval(timer);
  }, [paused, count]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="CFMoto model slideshow"
      className="relative h-[540px] w-full overflow-hidden bg-ink md:h-[72vh] md:min-h-[540px]"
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
          <SafeImage
            src={slide.image}
            alt={slide.title}
            loading={i === 0 ? 'eager' : 'lazy'}
            className="absolute inset-0 h-full w-full object-cover"
          />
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

// ─── Horizontal gear band (accessories / spare parts) ──────────────────

function GearBand({
  kicker,
  title,
  text,
  image,
  imageAlt,
  cta,
  onCta,
  reverse = false,
}: {
  kicker: string;
  title: string;
  text: string;
  image: string;
  imageAlt: string;
  cta: string;
  onCta: () => void;
  reverse?: boolean;
}) {
  return (
    <div className="mx-auto grid w-full max-w-7xl items-center gap-8 px-4 py-12 md:grid-cols-2 md:px-6 md:py-16">
      <div className={`overflow-hidden rounded-lg border border-line ${reverse ? 'md:order-2' : ''}`}>
        <SafeImage
          src={image}
          alt={imageAlt}
          className="aspect-[16/10] w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
        />
      </div>
      <div className={reverse ? 'md:order-1' : ''}>
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-accent-brand">{kicker}</p>
        <h2 className="mt-2 font-serif text-2xl font-bold text-ink md:text-3xl">{title}</h2>
        <div className="mt-3 h-0.5 w-12 rounded-full bg-accent-brand" aria-hidden />
        <p className="mt-4 max-w-lg leading-relaxed text-[#3a4045]">{text}</p>
        <Button
          variant="outline"
          onClick={onCta}
          className="mt-6 min-h-11 border-accent-brand/40 text-accent-deep hover:bg-accent-brand hover:text-white"
        >
          {cta}
        </Button>
      </div>
    </div>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────

export function HomePage({ content }: { content: SiteContentMap }) {
  const { navigate } = useApp();
  const [bikes, setBikes] = useState<PublicMotorcycle[]>([]);
  const [accessories, setAccessories] = useState<PublicProduct[]>([]);
  const [parts, setParts] = useState<PublicProduct[]>([]);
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
  const slides: HeroSlide[] =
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

  return (
    <>
      {/* ── Hero slideshow (the models themselves) ───────────────────── */}
      <HeroSlideshow slides={slides} />

      {/* ── CTAs — outside the photo area ────────────────────────────── */}
      <section aria-label="Quick actions" className="border-b border-line bg-white">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-4 px-4 py-5 sm:flex-row md:px-6">
          <p className="text-center text-sm text-[#3a4045] sm:text-left">
            {bikes.length > 0
              ? `${bikes.length} models on the floor right now — find the one that fits your ride.`
              : 'Explore the CFMoto range at Buddha Chowk, Pokhara.'}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button
              onClick={() => navigate({ page: 'motorcycles' })}
              className="min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep"
            >
              Explore motorcycles
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate({ page: 'test-ride' })}
              className="min-h-11 border-ink/25 px-6 text-ink hover:bg-ink hover:text-white"
            >
              Book a test ride
            </Button>
          </div>
        </div>
      </section>

      {/* ── Events ───────────────────────────────────────────────────── */}
      {events.length > 0 ? (
        <section className="bg-mist py-14 md:py-20">
          <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
            <SectionHeader kicker="What&apos;s happening" title="Events" />
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {events.map((ev, i) => (
                <article
                  key={`event-${i}`}
                  className="flex flex-col overflow-hidden rounded-lg border border-line bg-white"
                >
                  <div className="relative">
                    <SafeImage
                      src={ev.image}
                      alt={ev.title}
                      className="aspect-[16/10] w-full object-cover"
                    />
                    {ev.date ? (
                      <p className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-ink/85 px-3 py-1 text-xs font-medium text-white backdrop-blur">
                        <CalendarDays className="h-3.5 w-3.5 text-accent-brand" aria-hidden />
                        {ev.date}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="font-serif text-lg font-semibold text-ink">{ev.title}</h3>
                    {ev.location ? (
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-[#6f7578]">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-accent-deep" aria-hidden />
                        {ev.location}
                      </p>
                    ) : null}
                    {ev.text ? (
                      <p className="mt-2.5 text-sm leading-relaxed text-[#3a4045] line-clamp-3">{ev.text}</p>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ── Featured motorcycle — the showroom showpiece ─────────────── */}
      {showpiece ? (
        <section className="py-14 md:py-20">
          <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
            <SectionHeader kicker="Star of the showroom" title="Featured motorcycle" />
            <article className="mt-8 grid items-center gap-8 lg:grid-cols-2">
              <button
                type="button"
                onClick={() => navigate({ page: 'motorcycle-detail', slug: showpiece.slug })}
                aria-label={`View details for ${showpieceLabel}`}
                className="group block overflow-hidden rounded-lg border border-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2"
              >
                <SafeImage
                  src={showpiece.images[0]}
                  alt={`${showpieceLabel} — the current showpiece at CFMoto Pokhara`}
                  className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
              </button>
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#6f7578]">
                  {CATEGORY_LABELS[showpiece.category] ?? showpiece.category} · {showpiece.year}
                </p>
                <h3 className="mt-2 font-serif text-3xl font-bold text-ink md:text-4xl">{showpieceLabel}</h3>
                <div className="mt-4">
                  <AvailabilityBadge
                    availability={showpiece.availability}
                    label={showpiece.availabilityLabel}
                  />
                </div>
                <p className="mt-4 max-w-lg leading-relaxed text-[#3a4045]">
                  {shortBlurb(showpiece.description)}
                </p>
                <p className="mt-5 font-mono text-2xl font-semibold text-ink">
                  {formatNpr(showpiece.priceNpr)}
                  <span className="ml-2 font-sans text-xs font-normal text-[#6f7578]">ex-showroom, incl. VAT</span>
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Button
                    onClick={() => navigate({ page: 'motorcycle-detail', slug: showpiece.slug })}
                    className="min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep"
                  >
                    View this bike
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => navigate({ page: 'test-ride', prefillSlug: showpiece.slug })}
                    className="min-h-11 border-ink/25 px-6 text-ink hover:bg-ink hover:text-white"
                  >
                    Book a test ride
                  </Button>
                </div>
              </div>
            </article>
          </div>
        </section>
      ) : null}

      {/* ── Accessories — long horizontal band ───────────────────────── */}
      <section className="border-y border-line bg-mist">
        <GearBand
          kicker="Gear up"
          title="Accessories"
          text="Helmets, riding jackets, gloves and luggage — everything you need to outfit your CFMoto, fitted and ready at the showroom."
          image={accessories.find((p) => p.image)?.image || '/images/helmet.png'}
          imageAlt="CFMoto riding gear and accessories"
          cta="Browse accessories"
          onCta={() => navigate({ page: 'accessories' })}
        />
      </section>

      {/* ── Spare parts — long horizontal band ───────────────────────── */}
      <section>
        <GearBand
          reverse
          kicker="Workshop stock"
          title="Spare parts"
          text="Genuine CFMoto parts for the 250–450 range — filters, brakes, chains and more, fitted by our workshop or shipped Nepal-wide."
          image={parts.find((p) => p.image)?.image || '/images/brakepad.png'}
          imageAlt="Genuine CFMoto spare parts"
          cta="Browse spare parts"
          onCta={() => navigate({ page: 'parts' })}
        />
      </section>

      {/* ── Locate us ────────────────────────────────────────────────── */}
      <section className="bg-ink text-white">
        <div className="mx-auto grid w-full max-w-7xl items-center gap-8 px-4 py-14 md:grid-cols-2 md:px-6 md:py-20">
          <SafeImage
            src="/images/showroom.png"
            alt="CFMoto Pokhara showroom at Buddha Chowk"
            className="aspect-[4/3] w-full rounded-lg border border-white/10 object-cover"
          />
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.25em] text-accent-brand">Locate us</p>
            <h2 className="mt-2 font-serif text-2xl font-bold md:text-3xl">{content.showroom_name}</h2>
            <div className="mt-3 h-0.5 w-12 rounded-full bg-accent-brand" aria-hidden />
            <ul className="mt-6 space-y-3 text-sm text-white/80">
              <li className="flex gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                <span>{content.showroom_address}</span>
              </li>
              <li className="flex gap-3">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                <span>{content.showroom_hours}</span>
              </li>
              <li className="flex gap-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                <a
                  href={`tel:${(content.showroom_phone ?? '').replace(/\s+/g, '')}`}
                  className="transition-colors hover:text-white hover:underline"
                >
                  {content.showroom_phone}
                </a>
              </li>
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild className="min-h-11 bg-[#46875c] text-white hover:bg-[#38704c]">
                <a href={`https://wa.me/${waNumber}`} target="_blank" rel="noreferrer">
                  <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp us
                </a>
              </Button>
              <Button
                asChild
                variant="outline"
                className="min-h-11 border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"
              >
                <a href={content.showroom_map_url} target="_blank" rel="noreferrer">
                  Get directions
                </a>
              </Button>
            </div>
          </div>
        </div>
      </section>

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
