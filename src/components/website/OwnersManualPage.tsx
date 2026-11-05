'use client';

// Owner's Manual — per-model manual downloads on the KTM dark theme, laid out
// like the big-brand after-sales manual pages: dark hero with breadcrumb, then
// one photo card per published motorcycle, each with its own Download button.
// The document link comes from the bike's dashboard-managed manualUrl — every
// model gets its own manual. Bikes without a document fall back to a WhatsApp
// "ask the workshop" action. Header copy comes from the manual_* content keys
// with fallbacks; nothing inventory-related is hardcoded.

import { useCallback, useEffect, useState } from 'react';
import {
  ChevronRight,
  Download,
  FileText,
  Home,
  MessageCircle,
  TriangleAlert,
} from 'lucide-react';
import { apiGet } from '@/lib/client-api';
import type { PublicMotorcycle, SiteContentMap } from '@/lib/types';
import { CATEGORY_LABELS } from '@/lib/public-status';
import { useApp } from '@/components/providers/AppProvider';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { SafeImage } from '@/components/SafeImage';
import { cn } from '@/lib/utils';

const catLabel = (category: string) => (CATEGORY_LABELS[category] ?? category).toUpperCase();

const DOWNLOAD_CLASSES =
  'min-h-11 rounded-none border-white/30 bg-transparent px-7 font-mono text-xs font-bold uppercase tracking-[0.22em] text-white transition-all duration-300 hover:border-accent-brand hover:bg-transparent hover:text-accent-brand';

function ManualCard({ mc, whatsapp }: { mc: PublicMotorcycle; whatsapp: string }) {
  const { navigate } = useApp();
  const image = mc.images[0] ?? '';
  const description =
    mc.description.trim() ||
    `Official ${mc.brand} ${mc.name} owner's manual — controls, break-in rules, maintenance schedule and specifications.`;

  const waText = encodeURIComponent(
    `Hello Himalayan Auto Nexus, please send me the owner's manual for the ${mc.name}.`,
  );
  const waHref = `https://wa.me/${whatsapp.replace(/[^\d]/g, '')}?text=${waText}`;

  return (
    <figure className="group relative flex h-full flex-col overflow-hidden bg-ink outline-none transition-colors duration-300 focus-within:bg-white/[0.04] hover:bg-white/[0.04]">
      <div className="relative overflow-hidden">
        {image ? (
          <SafeImage
            src={image}
            alt={`${mc.brand} ${mc.name}`}
            className="aspect-[4/3] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
          />
        ) : (
          <div
            className="flex aspect-[4/3] w-full items-center justify-center bg-white/[0.04] transition-colors duration-300 group-hover:bg-white/[0.07]"
            aria-hidden
          >
            <FileText
              className="h-10 w-10 text-white/20 transition-all duration-500 group-hover:scale-110 group-hover:text-accent-brand/70"
              strokeWidth={1.25}
            />
          </div>
        )}
        {/* Hover wash + accent sweep — same language as the After Sales tiles */}
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/10 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100"
          aria-hidden
        />
        <div
          className="absolute bottom-0 left-0 h-[3px] w-0 bg-accent-brand transition-[width] duration-500 ease-out group-hover:w-full"
          aria-hidden
        />
      </div>

      <figcaption className="flex flex-1 flex-col items-center px-5 py-7 text-center md:px-6 md:py-8">
        <h3 className="font-mono text-sm font-bold uppercase leading-snug tracking-[0.2em] text-white transition-colors duration-300 group-hover:text-accent-brand md:text-[15px]">
          {mc.name}
        </h3>
        <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.25em] text-white/45">
          {catLabel(mc.category)} · {mc.year}
        </p>
        <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-white/55 transition-colors duration-300 group-hover:text-white/80 md:text-[13px]">
          {description}
        </p>
        <div className="mt-auto flex flex-1 items-end pt-5">
          {mc.manualUrl ? (
            <Button asChild variant="outline" className={DOWNLOAD_CLASSES}>
              <a href={mc.manualUrl} target="_blank" rel="noreferrer" download>
                Download <Download className="h-3.5 w-3.5" aria-hidden />
              </a>
            </Button>
          ) : (
            <Button asChild variant="outline" className={DOWNLOAD_CLASSES}>
              <a href={waHref} target="_blank" rel="noreferrer">
                Ask the workshop <MessageCircle className="h-3.5 w-3.5" aria-hidden />
              </a>
            </Button>
          )}
        </div>
      </figcaption>
    </figure>
  );
}

export function OwnersManualPage({ content }: { content: SiteContentMap }) {
  const { navigate } = useApp();
  const [bikes, setBikes] = useState<PublicMotorcycle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<{ motorcycles: PublicMotorcycle[] }>('/api/public/motorcycles');
      setBikes(res.motorcycles ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load the manuals.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, retry]);

  const kicker = content.manual_kicker || 'AFTER SALES · DOCUMENTS';
  const title = content.manual_title || "Owner's Manual";
  const intro =
    content.manual_text ||
    'Every manual below matches one model — controls, break-in, maintenance schedule and specifications. Pick your machine and download.';
  const whatsapp = content.showroom_whatsapp ?? '';

  return (
    <article>
      {/* ── Dark hero with breadcrumb ─────────────────────────────────── */}
      <section className="bg-ink text-white">
        <div className="mx-auto w-full max-w-7xl px-4 pb-12 pt-10 md:px-6 md:pb-14 md:pt-14">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-accent-brand">{kicker}</p>
          <h1 className="mt-4 font-mono text-4xl font-bold uppercase leading-[0.95] tracking-tight break-words sm:text-5xl md:text-6xl">
            {title}
          </h1>

          <nav aria-label="Breadcrumb" className="mt-6 flex flex-wrap items-center gap-1 text-sm text-white/55">
            <button
              type="button"
              onClick={() => navigate({ page: 'home' })}
              aria-label="Home"
              className="rounded p-1 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
            >
              <Home className="h-4 w-4" aria-hidden />
            </button>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            <button
              type="button"
              onClick={() => navigate({ page: 'after-sales' })}
              className="rounded px-1 py-0.5 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
            >
              After Sales
            </button>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            <span className="px-1 text-white" aria-current="page">
              Owner&apos;s Manual
            </span>
          </nav>

          {intro ? (
            <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-white/70">{intro}</p>
          ) : null}
        </div>
      </section>

      {/* ── Per-model manual grid ─────────────────────────────────────── */}
      <section aria-label="Model manuals" className="bg-ink text-white">
        <div className="mx-auto w-full max-w-7xl pb-16 md:pb-20">
          {loading ? (
            <div className="grid gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="bg-ink p-0">
                  <Skeleton className="aspect-[4/3] w-full rounded-none" />
                  <div className="space-y-3 px-6 py-8">
                    <Skeleton className="mx-auto h-4 w-40 rounded-none bg-white/10" />
                    <Skeleton className="mx-auto h-3 w-24 rounded-none bg-white/10" />
                    <Skeleton className="mx-auto h-11 w-36 rounded-none bg-white/10" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="mx-4 flex flex-col items-center rounded-lg border border-white/15 bg-white/[0.03] px-6 py-14 text-center md:mx-6">
              <TriangleAlert className="h-8 w-8 text-warn" aria-hidden />
              <h2 className="mt-3 font-serif text-xl font-semibold text-white">
                We couldn&apos;t load the manuals
              </h2>
              <p className="mt-1 text-sm text-white/60">{error} — please try again.</p>
              <Button
                onClick={() => setRetry((r) => r + 1)}
                variant="outline"
                className="mt-5 min-h-11 rounded-none border-white/30 px-6 font-mono text-xs font-bold uppercase tracking-[0.22em] text-white hover:border-accent-brand hover:text-accent-brand"
              >
                Try again
              </Button>
            </div>
          ) : bikes.length === 0 ? (
            <div className="mx-4 flex flex-col items-center rounded-lg border border-white/15 bg-white/[0.03] px-6 py-14 text-center md:mx-6">
              <FileText className="h-8 w-8 text-white/40" aria-hidden />
              <h2 className="mt-3 font-serif text-xl font-semibold text-white">
                Manuals are being uploaded
              </h2>
              <p className="mt-1 text-sm text-white/60">
                Our model list is being updated — please check back soon or contact the workshop.
              </p>
            </div>
          ) : (
            <div className="grid gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
              {bikes.map((mc) => (
                <ManualCard key={mc.id} mc={mc} whatsapp={whatsapp} />
              ))}
            </div>
          )}
        </div>
      </section>
    </article>
  );
}
