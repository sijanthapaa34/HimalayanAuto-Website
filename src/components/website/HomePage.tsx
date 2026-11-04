'use client';

// Public landing page: hero, featured bikes, why-CFMoto, latest arrivals,
// gear & parts teaser, showroom spotlight and the test-ride band.

import { useCallback, useEffect, useState } from 'react';
import {
  BadgeCheck,
  Clock,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  TriangleAlert,
  Wrench,
} from 'lucide-react';
import { apiGet } from '@/lib/client-api';
import type { PublicMotorcycle, PublicProduct, SiteContentMap } from '@/lib/types';
import { useApp } from '@/components/providers/AppProvider';
import { SafeImage } from '@/components/SafeImage';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { MotorcycleCard } from '@/components/website/MotorcycleCard';

const WHY_ICONS = [ShieldCheck, Wrench, BadgeCheck];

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
      <Skeleton className="h-[520px] w-full rounded-none md:h-[60vh]" />
      <div className="mx-auto w-full max-w-7xl px-4 py-14 md:px-6 md:py-20">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="mt-3 h-9 w-72" />
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-80 rounded-lg" />
          ))}
        </div>
        <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-72 rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  );
}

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

  const openMotorcycle = useCallback(
    (slug: string) => navigate({ page: 'motorcycle-detail', slug }),
    [navigate],
  );

  if (loading) return <HomeLoadingState />;
  if (error) return <HomeErrorPanel message={error} onRetry={() => void load()} />;

  const featuredFlagged = bikes.filter((b) => b.featured);
  const featuredList = (featuredFlagged.length > 0 ? featuredFlagged : bikes).slice(0, 3);
  const newest = [...bikes].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, 4);
  const waNumber = (content.showroom_whatsapp ?? '').replace(/[^\d]/g, '');

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section className="relative flex min-h-[520px] items-end md:min-h-[68vh]">
        <SafeImage
          src={content.hero_image}
          alt="CFMoto motorcycles at the Pokhara showroom"
          className="absolute inset-0 h-full w-full object-cover"
          loading="eager"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/55 to-ink/20" aria-hidden />
        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-16 md:px-6">
          <p className="border-l-2 border-accent-brand pl-3 font-mono text-[11px] uppercase tracking-[0.3em] text-white/85 md:text-xs">
            {content.hero_kicker}
          </p>
          <h1 className="mt-4 max-w-2xl font-serif text-4xl font-bold text-white md:text-6xl">
            {content.hero_title}
          </h1>
          <p className="mt-4 max-w-xl text-white/85">{content.hero_subtitle}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button
              onClick={() => navigate({ page: 'motorcycles' })}
              className="min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep"
            >
              Explore motorcycles
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate({ page: 'test-ride' })}
              className="min-h-11 border-white/40 bg-transparent px-6 text-white hover:bg-white/10 hover:text-white"
            >
              Book a test ride
            </Button>
          </div>
        </div>
      </section>

      {/* ── Featured motorcycles ─────────────────────────────────────── */}
      {featuredList.length > 0 ? (
        <section className="py-14 md:py-20">
          <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
            <SectionHeader kicker="Showroom picks" title="Featured motorcycles" />
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featuredList.map((mc) => (
                <MotorcycleCard key={mc.id} mc={mc} onOpen={openMotorcycle} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ── Why CFMoto ───────────────────────────────────────────────── */}
      <section className="py-14 md:py-20">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <div className="grid gap-6 md:grid-cols-3">
            {[1, 2, 3].map((i) => {
              const Icon = WHY_ICONS[i - 1];
              return (
                <div key={i} className="rounded-lg border border-line bg-mist p-6">
                  <span className="flex h-10 w-10 items-center justify-center rounded-md bg-accent-brand/10 text-accent-deep">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <h3 className="mt-4 font-serif text-lg font-semibold text-ink">
                    {content[`why${i}_title`]}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#3a4045]">{content[`why${i}_text`]}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Latest arrivals ──────────────────────────────────────────── */}
      {newest.length > 0 ? (
        <section className="bg-mist py-14 md:py-20">
          <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
            <SectionHeader kicker="Just landed" title="Latest arrivals" />
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {newest.map((mc) => (
                <MotorcycleCard key={mc.id} mc={mc} onOpen={openMotorcycle} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ── Gear & parts teaser ──────────────────────────────────────── */}
      <section className="py-14 md:py-20">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <div className="grid gap-6 md:grid-cols-2">
            <article className="flex flex-col overflow-hidden rounded-lg border border-line bg-white">
              <div className="overflow-hidden">
                <SafeImage
                  src={accessories.find((p) => p.image)?.image || '/images/showroom.png'}
                  alt="CFMoto riding gear and accessories"
                  className="aspect-[16/9] w-full object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col p-6">
                <h3 className="font-serif text-xl font-semibold text-ink">Accessories</h3>
                <p className="mt-1.5 text-sm text-[#3a4045]">Riding gear and accessories for every CFMoto.</p>
                <Button
                  variant="outline"
                  onClick={() => navigate({ page: 'accessories' })}
                  className="mt-4 min-h-11 self-start border-accent-brand/40 text-accent-deep hover:bg-accent-brand hover:text-white"
                >
                  Browse accessories
                </Button>
              </div>
            </article>
            <article className="flex flex-col overflow-hidden rounded-lg border border-line bg-white">
              <div className="overflow-hidden">
                <SafeImage
                  src={parts.find((p) => p.image)?.image || '/images/showroom.png'}
                  alt="Genuine CFMoto spare parts"
                  className="aspect-[16/9] w-full object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col p-6">
                <h3 className="font-serif text-xl font-semibold text-ink">Spare Parts</h3>
                <p className="mt-1.5 text-sm text-[#3a4045]">
                  Genuine CFMoto parts — fitted by our workshop, shipped Nepal-wide.
                </p>
                <Button
                  variant="outline"
                  onClick={() => navigate({ page: 'parts' })}
                  className="mt-4 min-h-11 self-start border-accent-brand/40 text-accent-deep hover:bg-accent-brand hover:text-white"
                >
                  Browse spare parts
                </Button>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* ── Showroom spotlight ───────────────────────────────────────── */}
      <section className="bg-mist py-14 md:py-20">
        <div className="mx-auto grid w-full max-w-7xl items-center gap-8 px-4 md:grid-cols-2 md:px-6">
          <SafeImage
            src="/images/showroom.png"
            alt="CFMoto Pokhara showroom at Buddha Chowk"
            className="aspect-[4/3] w-full rounded-lg border border-line object-cover"
          />
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.25em] text-accent-brand">The showroom</p>
            <h2 className="mt-2 font-serif text-2xl font-bold text-ink md:text-3xl">{content.showroom_name}</h2>
            <div className="mt-3 h-0.5 w-12 rounded-full bg-accent-brand" aria-hidden />
            <ul className="mt-6 space-y-3 text-sm text-[#3a4045]">
              <li className="flex gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-deep" aria-hidden />
                <span>{content.showroom_address}</span>
              </li>
              <li className="flex gap-3">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent-deep" aria-hidden />
                <span>{content.showroom_hours}</span>
              </li>
              <li className="flex gap-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent-deep" aria-hidden />
                <a
                  href={`tel:${(content.showroom_phone ?? '').replace(/\s+/g, '')}`}
                  className="transition-colors hover:text-ink hover:underline"
                >
                  {content.showroom_phone}
                </a>
              </li>
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                asChild
                className="min-h-11 bg-[#46875c] text-white hover:bg-[#38704c]"
              >
                <a
                  href={`https://wa.me/${waNumber}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp us
                </a>
              </Button>
              <Button asChild variant="outline" className="min-h-11">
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
