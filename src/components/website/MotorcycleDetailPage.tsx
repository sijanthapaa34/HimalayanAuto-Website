'use client';

// Motorcycle MODEL DETAIL page — CFMOTO-style dark editorial presentation.
//
// Backend reality this page is built around (do not "fix" here — the backend
// DTOs are the contract, see src/lib/backend/types.ts):
// - publicService.modelDetail(slug) → PublicModelDetail with `variants` and
//   `specifications` always null (backend TODO) — so NO variant/spec sections
//   are rendered from the detail endpoint.
// - publicService.motorcycles() → the AVAILABLE stock units. The variant /
//   colour / price matrix below ("Choose your unit") is built from those units.
//
// Structure: sticky full-viewport hero that the ink cover slides up over,
// numbered chapter rail with scroll-spy on the left edge, topo-band facts
// strip, overview chapter with CTA strip, unit rows, inquiry chapter
// (shared InquiryForm) and a related-models rail.

import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  MessagesSquare,
  Phone,
  SearchX,
  TriangleAlert,
} from 'lucide-react';
import { publicService } from '@/lib/backend/services';
import { ApiError, assetUrl } from '@/lib/backend/client';
import type { PublicModelDetail, PublicMotorcycle } from '@/lib/backend/types';
import { formatNpr } from '@/lib/format';
import { SHOWROOM } from '@/lib/site-identity';
import { useApp } from '@/components/providers/AppProvider';
import { SafeImage } from '@/components/SafeImage';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { InquiryForm } from '@/components/website/InquiryForm';
import { Reveal } from '@/components/website/Reveal';

// ─── Chapters (rail order = page order) ──────────────────────────────────

const CHAPTERS: { id: string; label: string }[] = [
  { id: 'hero', label: 'The machine' },
  { id: 'overview', label: 'Overview' },
  { id: 'units', label: 'Choose your unit' },
  { id: 'inquiry', label: 'Enquire' },
  { id: 'related', label: 'More models' },
];

// ─── Helpers ──────────────────────────────────────────────────────────────

/** Most frequent model year across the unit's stock (mode). */
function modeModelYear(units: PublicMotorcycle[]): number | null {
  const counts = new Map<number, number>();
  for (const u of units) counts.set(u.modelYear, (counts.get(u.modelYear) ?? 0) + 1);
  let best: number | null = null;
  let bestN = 0;
  for (const [year, n] of counts) {
    if (n > bestN) {
      best = year;
      bestN = n;
    }
  }
  return best;
}

/** Min / max selling price across units (null when no unit carries a price). */
function priceRange(units: PublicMotorcycle[]): { min: number | null; max: number | null } {
  let min: number | null = null;
  let max: number | null = null;
  for (const u of units) {
    if (u.sellingPrice == null) continue;
    min = min === null ? u.sellingPrice : Math.min(min, u.sellingPrice);
    max = max === null ? u.sellingPrice : Math.max(max, u.sellingPrice);
  }
  return { min, max };
}

/** NPR price hint for the title block: single price or "from – to" range. */
function priceHint(units: PublicMotorcycle[]): string | null {
  const { min, max } = priceRange(units);
  if (min === null || max === null) return null;
  return min === max ? formatNpr(min) : `${formatNpr(min)} – ${formatNpr(max)}`;
}

// Swatch palette: colour names are free-form strings (no colorHex on the
// public unit DTO), so we map common paint names to curated hexes and fall
// back to a stable name-hash pick. Never invented per-unit — always derived
// deterministically from the colour NAME the staff member typed.
const COLOR_KEYWORDS: [RegExp, string][] = [
  [/red|crimson|scarlet|ruby|cherry/i, '#b23a34'],
  [/blue|navy|ocean|sky|azure/i, '#3681a6'],
  [/black|midnight|phantom|onyx|noir/i, '#23252a'],
  [/white|pearl|ivory|frost|arctic/i, '#e8e8e4'],
  [/silver|titanium|platinum/i, '#aeb4ba'],
  [/gr[ae]y|steel|gunmetal|graphite/i, '#7c838a'],
  [/green|forest|olive|moss|fir/i, '#3f7d5a'],
  [/orange|sunset|tangerine|copper/i, '#d07b2e'],
  [/yellow|lemon|lime/i, '#d3a53a'],
  [/gold|sand|khaki|tan|beige/i, '#b3893b'],
  [/brown|bronze|earth|mocha/i, '#7a5237'],
  [/purple|violet|plum|magenta/i, '#7c4b8f'],
];
const SWATCH_FALLBACK = [
  '#3681a6', '#3f7d5a', '#b23a34', '#d07b2e', '#7c838a',
  '#7a5237', '#7c4b8f', '#4a6d8c', '#8f6f3f', '#54606a',
];

function swatchFor(color: string | null): string {
  if (!color) return '#5d6a74';
  for (const [re, hex] of COLOR_KEYWORDS) if (re.test(color)) return hex;
  let hash = 0;
  for (let i = 0; i < color.length; i += 1) hash = (hash * 31 + color.charCodeAt(i)) >>> 0;
  return SWATCH_FALLBACK[hash % SWATCH_FALLBACK.length];
}

/** Status pill label/tone — public units are always AVAILABLE, but stay honest. */
function statusPill(status: string): { label: string; tone: string } {
  if (status === 'AVAILABLE') {
    return { label: 'Available', tone: 'bg-[#46875c]/25 text-[#8fd6ac] [&_.dot]:bg-[#8fd6ac]' };
  }
  return {
    label: status.toLowerCase().replace(/_/g, ' '),
    tone: 'bg-white/10 text-white/75 [&_.dot]:bg-white/75',
  };
}

interface RelatedModel {
  modelSlug: string;
  name: string;
  brandName: string;
  min: number | null;
  max: number | null;
  image: string | null;
  units: number;
}

/** Other models currently in stock, grouped from the public unit list. */
function relatedModels(all: PublicMotorcycle[], currentSlug: string): RelatedModel[] {
  const map = new Map<string, RelatedModel>();
  for (const u of all) {
    if (u.modelSlug === currentSlug) continue;
    const g = map.get(u.modelSlug) ?? {
      modelSlug: u.modelSlug,
      name: u.modelName,
      brandName: u.brandName,
      min: null,
      max: null,
      image: null,
      units: 0,
    };
    g.units += 1;
    if (u.sellingPrice != null) {
      g.min = g.min === null ? u.sellingPrice : Math.min(g.min, u.sellingPrice);
      g.max = g.max === null ? u.sellingPrice : Math.max(g.max, u.sellingPrice);
    }
    if (!g.image && u.imageUrl) g.image = u.imageUrl;
    map.set(u.modelSlug, g);
  }
  return [...map.values()].slice(0, 3);
}

// ─── Chapter rail — numbered progress with scroll-spy (cfmoto.com style) ──

function ChapterRail({ brand, active }: { brand: string; active: string }) {
  return (
    <div className="fixed top-1/2 left-5 z-30 hidden -translate-y-1/2 flex-col items-center gap-3 lg:flex">
      <span className="font-mono text-[10px] font-bold tracking-[0.5em] text-white/60 [writing-mode:vertical-rl]">
        {brand}
      </span>
      <nav
        aria-label="Page chapters"
        className="relative flex flex-col items-center rounded-full border border-white/15 bg-ink/70 px-1.5 py-3 shadow-[0_8px_30px_rgba(0,0,0,0.35)] backdrop-blur-sm"
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-4 left-1/2 w-px -translate-x-1/2 bg-white/20"
        />
        {CHAPTERS.map((chapter, i) => {
          const isActive = active === chapter.id;
          return (
            <button
              key={chapter.id}
              type="button"
              onClick={() =>
                document
                  .getElementById(`mc-${chapter.id}`)
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
              aria-label={`Go to ${chapter.label}`}
              aria-current={isActive ? 'true' : undefined}
              className="group relative z-10 flex h-8 w-8 items-center justify-center"
            >
              <span
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full border font-mono text-[10px] font-bold transition-all duration-300',
                  isActive
                    ? 'scale-110 border-accent-brand bg-accent-brand text-white'
                    : 'border-white/30 bg-ink/80 text-white/60 group-hover:border-white/70 group-hover:text-white',
                )}
              >
                {i + 1}
              </span>
              <span
                aria-hidden
                className="pointer-events-none absolute left-full ml-3 rounded border border-white/15 bg-ink/90 px-2 py-1 font-mono text-[10px] tracking-[0.2em] whitespace-nowrap text-white uppercase opacity-0 shadow-lg backdrop-blur-sm transition-all duration-300 group-hover:translate-x-1 group-hover:opacity-100"
              >
                {chapter.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────

type LoadState = 'loading' | 'ready' | 'not-found' | 'error';

export function MotorcycleDetailPage({ slug }: { slug: string }) {
  const { navigate } = useApp();
  const [status, setStatus] = useState<LoadState>('loading');
  const [detail, setDetail] = useState<PublicModelDetail | null>(null);
  const [allUnits, setAllUnits] = useState<PublicMotorcycle[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [activeChapter, setActiveChapter] = useState('hero');

  // Parallel fetch: model detail + full available-unit list.
  useEffect(() => {
    let alive = true;
    (async () => {
      setStatus('loading');
      setDetail(null);
      setAllUnits([]);
      setSelectedUnitId(null);
      setActiveChapter('hero');
      window.scrollTo({ top: 0 });
      try {
        const [d, motorcycles] = await Promise.all([
          publicService.modelDetail(slug),
          publicService.motorcycles(),
        ]);
        if (!alive) return;
        setDetail(d);
        setAllUnits(motorcycles);
        document.title = `${d.name} — ${SHOWROOM.name}`;
        setStatus('ready');
      } catch (err) {
        if (!alive) return;
        if (err instanceof ApiError && err.status === 404) {
          setStatus('not-found');
        } else {
          setLoadError(err instanceof Error ? err.message : 'Failed to load this model.');
          setStatus('error');
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [slug, retry]);

  const units = detail
    ? allUnits
        .filter((u) => u.modelSlug === slug)
        .slice()
        .sort((a, b) => (a.sellingPrice ?? Infinity) - (b.sellingPrice ?? Infinity))
    : [];
  const firstUnit = units[0] ?? null;

  // Scroll-spy: active chapter = last one whose top rose above the spy line.
  useEffect(() => {
    if (status !== 'ready' || !detail) return;
    let frame = 0;
    const check = () => {
      frame = 0;
      const line = window.innerHeight * 0.42;
      let current = CHAPTERS[0]?.id ?? 'hero';
      for (const chapter of CHAPTERS) {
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
  }, [status, detail]);

  const scrollToInquiry = (unitId?: string) => {
    if (unitId) setSelectedUnitId(unitId);
    document.getElementById('inquiry')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // ── States: loading / not found / error ────────────────────────────────
  if (status === 'loading') return <DetailSkeleton />;

  if (status === 'not-found') {
    return (
      <section className="bg-ink py-24 text-white">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <div className="mx-auto flex max-w-md flex-col items-center rounded-lg border border-white/15 bg-white/5 p-8 text-center">
            <SearchX className="h-8 w-8 text-white/50" aria-hidden />
            <h1 className="mt-3 font-serif text-2xl font-semibold">Model not found</h1>
            <p className="mt-2 text-sm text-white/60">
              No model lives at this address. It may have been renamed or unpublished.
            </p>
            <Button
              onClick={() => navigate({ page: 'motorcycles' })}
              className="mt-6 min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep"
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
      <section className="bg-ink py-24 text-white">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <div className="mx-auto flex max-w-md flex-col items-center rounded-lg border border-white/15 bg-white/5 p-8 text-center">
            <TriangleAlert className="h-8 w-8 text-warn" aria-hidden />
            <h1 className="mt-3 font-serif text-xl font-semibold">We couldn&apos;t load this model.</h1>
            <p className="mt-1 text-sm text-white/60">{loadError ?? 'Please try again.'}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Button
                onClick={() => setRetry((r) => r + 1)}
                className="min-h-11 bg-accent-brand px-5 text-white hover:bg-accent-deep"
              >
                Try again
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate({ page: 'motorcycles' })}
                className="min-h-11 border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white"
              >
                Back to the lineup
              </Button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // ── Ready: derive everything from real backend data ────────────────────
  const name = detail.name;
  const kicker = [
    detail.brandName,
    detail.category ?? null,
    detail.displacement ? `${detail.displacement}cc` : null,
  ]
    .filter((part) => Boolean(part))
    .join(' · ');
  const unitCount = units.length;
  const subline =
    unitCount === 1
      ? '1 available unit at Buddha Chowk'
      : `${unitCount} available units at Buddha Chowk`;
  const price = priceHint(units);
  const heroUrl = assetUrl(detail.heroImageUrl) ?? assetUrl(firstUnit?.imageUrl ?? null);
  const facts: { label: string; value: string }[] = [];
  facts.push({ label: 'Available units', value: String(unitCount) });
  const year = modeModelYear(units);
  if (year) facts.push({ label: 'Model year', value: String(year) });
  if (detail.displacement) facts.push({ label: 'Displacement', value: `${detail.displacement}cc` });
  const { min } = priceRange(units);
  if (min !== null) facts.push({ label: 'Price from', value: formatNpr(min) });
  const paragraphs = (detail.description ?? '')
    .split('\n\n')
    .map((p) => p.trim())
    .filter(Boolean);
  const lead = paragraphs[0] ?? null;
  const rest = paragraphs.slice(1);
  const related = relatedModels(allUnits, slug);

  return (
    <article className="bg-ink text-white">
      <ChapterRail brand={detail.brandName.toUpperCase()} active={activeChapter} />

      {/* ── Sticky hero — the photo stays pinned while the ink cover below
          slides up over it. Only a bottom scrim touches the photo. ──────── */}
      <header id="mc-hero" className="sticky top-0 z-0 h-svh w-full overflow-hidden">
        {heroUrl ? (
          <SafeImage
            src={heroUrl}
            alt={`${name} — hero`}
            className="kenburns-loop h-full w-full object-cover object-center"
            loading="eager"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#334650] via-[#24313a] to-[#1a1b1c]">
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
          <span className="font-mono text-[10px] tracking-[0.35em] text-white uppercase">Scroll</span>
          <span className="flex h-9 w-5 items-start justify-center rounded-full border border-white/60 p-1.5">
            <span className="scroll-dot h-2 w-1 rounded-full bg-white" />
          </span>
        </div>
      </header>

      {/* ── Ink cover — title block slides up over the pinned hero ───────── */}
      <div className="relative z-10 bg-ink">
        <section aria-label={`${name} title`} className="border-t border-white/10 bg-ink">
          <Reveal className="mx-auto w-full max-w-7xl px-4 pt-16 pb-10 md:px-6 md:pt-20 md:pb-12">
            {kicker ? (
              <p className="flex items-center gap-3 font-mono text-[11px] tracking-[0.3em] text-white/70 uppercase md:text-xs">
                <span className="h-px w-8 bg-accent-brand" aria-hidden />
                {kicker}
              </p>
            ) : null}
            <h1 className="mt-4 font-serif text-5xl leading-[0.95] font-bold tracking-tight break-words md:text-7xl">
              {name}
            </h1>
            <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-3">
              <p className="font-mono text-xs tracking-[0.25em] text-white/60 uppercase">{subline}</p>
              {price ? (
                <p className="font-mono text-sm font-semibold text-accent-brand md:text-base">{price}</p>
              ) : null}
            </div>
          </Reveal>
        </section>

        {/* ── Facts strip — topo contour band, real backend data only ────── */}
        <section aria-label="Key facts" className="topo-band border-y border-ink/10">
          <div className="mx-auto flex w-full max-w-7xl flex-col divide-y divide-ink/10 px-4 md:px-6 sm:flex-row sm:divide-y-0">
            {facts.map((fact, i) => (
              <div
                key={fact.label}
                className={cn('group relative flex-1 overflow-hidden px-1 py-6 md:py-9', i > 0 && 'sm:border-l sm:border-ink/10 sm:pl-6')}
              >
                <Reveal delay={i * 70}>
                  <p className="font-mono text-xl leading-tight font-bold text-ink transition-colors duration-300 group-hover:text-accent-deep md:text-2xl">
                    {fact.value}
                  </p>
                  <p className="mt-1.5 font-mono text-[10px] tracking-[0.25em] text-ink/50 uppercase">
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
        <section id="mc-overview" aria-label="Overview" className="scroll-mt-16 bg-white text-ink">
          <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-24">
            <Reveal className="max-w-3xl">
              <p className="flex items-center gap-3 font-mono text-xs tracking-[0.35em] text-ink/45 uppercase">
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
            </Reveal>

            <Reveal
              delay={120}
              className="mt-10 flex flex-wrap items-center gap-3 border-t border-ink/10 pt-8"
            >
              <button
                type="button"
                onClick={() =>
                  firstUnit
                    ? navigate({ page: 'test-ride', prefillUnitId: firstUnit.id })
                    : navigate({ page: 'test-ride' })
                }
                className="group inline-flex min-h-12 items-center gap-3 rounded-full bg-ink px-7 text-sm font-semibold text-white transition-colors duration-300 hover:bg-accent-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2 focus-visible:ring-offset-white"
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

        {/* ── Chapter · Choose your unit — the real stock matrix ──────────── */}
        <section id="mc-units" aria-label="Choose your unit" className="scroll-mt-16 bg-ink">
          <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-24">
            <Reveal className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-xl">
                <p className="flex items-center gap-3 font-mono text-xs tracking-[0.35em] text-white/45 uppercase">
                  <span className="h-px w-8 bg-accent-brand" aria-hidden />
                  Choose your unit
                </p>
                <h2 className="mt-3 font-serif text-3xl font-bold tracking-tight md:text-5xl">
                  On the floor today
                </h2>
              </div>
              <p className="font-mono text-xs tracking-[0.25em] text-white/40 uppercase">
                {unitCount === 1 ? '01 unit' : `${String(unitCount).padStart(2, '0')} units`} · live stock
              </p>
            </Reveal>

            {unitCount === 0 ? (
              <Reveal delay={100} className="mt-10">
                <div className="flex flex-col items-start gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-6 md:flex-row md:items-center md:justify-between md:p-8">
                  <div>
                    <p className="font-serif text-xl font-semibold text-white">
                      No units of this model are on the floor right now.
                    </p>
                    <p className="mt-1 text-sm text-white/60">
                      New stock arrives regularly — call us and we&apos;ll tell you what&apos;s
                      coming, or when the next unit lands.
                    </p>
                  </div>
                  <a
                    href={SHOWROOM.phoneHref}
                    className="inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-none border border-white/25 px-5 font-mono text-xs font-bold tracking-[0.2em] text-white uppercase transition-colors hover:bg-white/10"
                  >
                    <Phone className="h-4 w-4" aria-hidden />
                    {SHOWROOM.phone}
                  </a>
                </div>
              </Reveal>
            ) : (
              <div className="mt-10 space-y-4">
                {units.map((unit, i) => (
                  <Reveal key={unit.id} delay={Math.min(i, 4) * 70}>
                    <UnitRow
                      unit={unit}
                      selected={selectedUnitId === unit.id}
                      onBook={() =>
                        navigate({ page: 'test-ride', prefillUnitId: unit.id })
                      }
                      onEnquire={() => scrollToInquiry(unit.id)}
                    />
                  </Reveal>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ── Chapter · Inquiry — shared form, pre-selects the chosen unit ── */}
        <section id="inquiry" aria-label="Enquire" className="scroll-mt-16 border-t border-white/10 bg-ink">
          <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-24">
            <Reveal className="max-w-2xl">
              <p className="flex items-center gap-3 font-mono text-xs tracking-[0.35em] text-white/45 uppercase">
                <span className="h-px w-8 bg-accent-brand" aria-hidden />
                Enquiries
              </p>
              <div className="mt-6 rounded-xl bg-mist p-6 text-ink md:p-8">
                <InquiryForm
                  subjectType="model_inquiry"
                  motorcycleId={selectedUnitId ?? undefined}
                  heading={`Enquire about ${name}`}
                  blurb="Leave your number — our sales team calls back within working hours."
                  tone="light"
                />
              </div>
            </Reveal>
          </div>
        </section>

        {/* ── Chapter · Related — other models from the live unit list ────── */}
        {related.length > 0 ? (
          <section
            id="mc-related"
            aria-label="More from the lineup"
            className="scroll-mt-16 border-t border-white/10 bg-white/[0.02]"
          >
            <div className="mx-auto w-full max-w-7xl px-4 py-14 md:px-6 md:py-20">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <h2 className="font-serif text-2xl font-bold md:text-3xl">More from the lineup</h2>
                <Button
                  onClick={() => navigate({ page: 'motorcycles' })}
                  variant="outline"
                  className="min-h-11 rounded-none border-white/25 bg-transparent font-mono text-xs font-bold tracking-[0.2em] text-white uppercase hover:bg-white/10 hover:text-white"
                >
                  View all models
                </Button>
              </div>
              <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {related.map((g, i) => (
                  <Reveal key={g.modelSlug} delay={i * 90} className="h-full">
                    <RelatedCard model={g} onOpen={() => navigate({ page: 'motorcycle-detail', slug: g.modelSlug })} />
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

// ─── Unit row — one stock unit: swatch, variant, stock id, price, CTAs ────

function UnitRow({
  unit,
  selected,
  onBook,
  onEnquire,
}: {
  unit: PublicMotorcycle;
  selected: boolean;
  onBook: () => void;
  onEnquire: () => void;
}) {
  const pill = statusPill(unit.status);
  const swatch = swatchFor(unit.color);
  const unitImage = assetUrl(unit.imageUrl);
  return (
    <article
      className={cn(
        'flex flex-col gap-5 rounded-xl border p-4 transition-colors duration-300 md:flex-row md:items-center md:gap-7 md:p-5',
        selected
          ? 'border-accent-brand/70 bg-white/[0.06]'
          : 'border-white/10 bg-white/[0.03] hover:border-accent-brand/50',
      )}
    >
      <div className="shrink-0 overflow-hidden rounded-lg border border-white/10 md:w-44">
        <SafeImage
          src={unitImage}
          alt={`${unit.modelName} ${unit.variantName} — stock ${unit.stockId}`}
          className="aspect-[16/10] w-full object-cover"
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h3 className="font-mono text-base font-bold tracking-tight text-white uppercase md:text-lg">
            {unit.variantName}
          </h3>
          <span className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap', pill.tone)}>
            <span className="dot mr-1.5 inline-block h-1.5 w-1.5 rounded-full" aria-hidden />
            {pill.label}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <span className="inline-flex items-center gap-2 text-sm text-white/70">
            <span
              aria-hidden
              style={{ backgroundColor: swatch }}
              className="inline-block h-4 w-4 rounded-full border border-white/40 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.25)]"
            />
            {unit.color ?? 'Colour as listed'}
          </span>
          <span className="font-mono text-xs tracking-[0.15em] text-white/45 uppercase">
            Stock {unit.stockId}
          </span>
          <span className="font-mono text-xs text-white/45">MY{unit.modelYear}</span>
        </div>
      </div>

      <div className="flex flex-col items-start gap-3 md:items-end">
        <p className="font-mono text-lg font-semibold text-white md:text-xl">
          {unit.sellingPrice != null ? formatNpr(unit.sellingPrice) : 'Price on request'}
        </p>
        <div className="flex flex-wrap gap-2.5">
          <Button
            onClick={onBook}
            size="sm"
            className="min-h-10 rounded-none bg-accent-brand px-4 font-mono text-[11px] font-bold tracking-[0.18em] text-white uppercase hover:bg-accent-deep"
          >
            <CalendarClock className="h-4 w-4" aria-hidden />
            Book test ride
          </Button>
          <Button
            onClick={onEnquire}
            size="sm"
            variant="outline"
            className="min-h-10 rounded-none border-white/25 bg-transparent px-4 font-mono text-[11px] font-bold tracking-[0.18em] text-white uppercase hover:bg-white/10 hover:text-white"
          >
            Enquire
          </Button>
        </div>
      </div>
    </article>
  );
}

// ─── Related card — other models grouped from the live unit list ──────────

function RelatedCard({ model, onOpen }: { model: RelatedModel; onOpen: () => void }) {
  const range =
    model.min !== null && model.max !== null
      ? model.min === model.max
        ? formatNpr(model.min)
        : `${formatNpr(model.min)} – ${formatNpr(model.max)}`
      : null;
  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`View details for ${model.name}`}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-lg border border-white/10 bg-white/[0.03] transition duration-200 hover:-translate-y-0.5 hover:border-accent-brand/60 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
    >
      <div className="overflow-hidden">
        <SafeImage
          src={assetUrl(model.image)}
          alt={model.name}
          className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-[10px] tracking-[0.25em] text-white/45 uppercase">
          {model.brandName} · {model.units} {model.units === 1 ? 'unit' : 'units'} in stock
        </p>
        <h3 className="font-mono text-base font-bold tracking-tight text-white uppercase">
          {model.name.toUpperCase()}
        </h3>
        <p className="font-mono text-sm font-semibold text-white/90">
          {range ?? 'Price on request'}
        </p>
      </div>
    </article>
  );
}

/** Large decorative brand lockup for the photo-less hero fallback. */
function BrandMarkWatermark() {
  return (
    <span className="flex flex-col items-center gap-6">
      <svg viewBox="0 0 28 28" aria-hidden className="h-24 w-24 text-white/40">
        <rect x="1.25" y="1.25" width="25.5" height="25.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M4.5 21.75 L11.5 9 L15.75 15.5 L18.25 12 L23.5 21.75 Z" fill="currentColor" />
      </svg>
      <span className="font-mono text-sm font-bold tracking-[0.5em] text-white/40 uppercase">
        {SHOWROOM.name}
      </span>
    </span>
  );
}

function DetailSkeleton() {
  return (
    <div aria-hidden className="bg-ink text-white">
      <div className="h-svh w-full bg-white/5" />
      <div className="mx-auto w-full max-w-7xl px-4 pt-16 md:px-6">
        <Skeleton className="h-4 w-52 bg-white/10" />
        <Skeleton className="mt-5 h-14 w-80 max-w-full bg-white/10 md:h-20" />
        <Skeleton className="mt-6 h-4 w-64 bg-white/10" />
      </div>
      <div className="mx-auto mt-12 w-full max-w-7xl px-4 md:px-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-none bg-white/10" />
          ))}
        </div>
        <div className="mt-12 space-y-4">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-32 rounded-xl bg-white/[0.07]" />
          ))}
        </div>
      </div>
    </div>
  );
}
