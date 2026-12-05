'use client';

// Owner's Manual page — dark page that groups the live CFMoto lineup by model.
// The backend has no manual-document store (documented limitation), so each
// model card states that manuals are issued with the vehicle at delivery and
// offers two real paths to get one: call the showroom, or ask via the
// inquiry desk on the contact page.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { FileText, Phone, TriangleAlert } from 'lucide-react';
import { assetUrl } from '@/lib/backend/client';
import type { PublicMotorcycleCard } from '@/lib/backend/types';
import { websiteService } from '@/lib/backend/services';
import { SHOWROOM } from '@/lib/site-identity';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { SafeImage } from '@/components/SafeImage';
import { useApp } from '@/components/providers/AppProvider';

const OUTLINE_DARK =
  'min-h-11 border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white';

function ModelCard({ model }: { model: PublicMotorcycleCard }) {
  const { navigate } = useApp();
  return (
    <figure className="group flex h-full flex-col overflow-hidden rounded-lg border border-white/10 bg-white/[0.02] outline-none transition-colors duration-300 focus-within:border-accent-brand/50 hover:border-accent-brand/50 hover:bg-white/[0.05]">
      <SafeImage
        src={assetUrl(model.images[0] ?? null)}
        alt={`${model.brand ?? 'CFMoto'} ${model.model ?? ''}`}
        className="aspect-[16/10] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
      />
      <figcaption className="flex flex-1 flex-col p-5 md:p-6">
        <h2 className="font-serif text-lg font-semibold leading-snug text-white md:text-xl">
          {model.model ?? 'CFMoto'}
        </h2>
        <p className="mt-1.5 font-mono text-xs uppercase tracking-[0.25em] text-white/45">
          {model.year ?? ''} · {model.brand ?? 'CFMoto'}
        </p>
        <p className="mt-3 text-sm leading-relaxed text-white/60">
          Owner&apos;s manuals are issued with the vehicle at delivery.
        </p>
        <div className="mt-auto flex flex-wrap gap-2.5 pt-5">
          <Button asChild className="min-h-11 bg-accent-brand px-4 text-white hover:bg-accent-deep">
            <a href={SHOWROOM.phoneHref}>
              <Phone className="h-4 w-4" aria-hidden /> Call the showroom
            </a>
          </Button>
          <Button variant="outline" onClick={() => navigate({ page: 'contact' })} className={OUTLINE_DARK}>
            Ask via inquiry
          </Button>
        </div>
      </figcaption>
    </figure>
  );
}

export function OwnersManualPage() {
  const [bikes, setBikes] = useState<PublicMotorcycleCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await websiteService.motorcycles();
      setBikes(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Failed to load the model list.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, retry]);

  // One card per unique model: name + year + cover image — the first
  // published listing encountered for each brand+model wins.
  const models = useMemo(() => {
    const byKey = new Map<string, PublicMotorcycleCard>();
    for (const mc of bikes) {
      const key = `${mc.brand ?? 'cfmoto'}::${mc.model ?? ''}`.toLowerCase();
      if (!byKey.has(key)) byKey.set(key, mc);
    }
    return Array.from(byKey.values());
  }, [bikes]);

  return (
    <article className="bg-ink text-white">
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="border-b border-white/10">
        <div className="mx-auto w-full max-w-7xl px-4 pb-12 pt-14 md:px-6 md:pb-14 md:pt-20">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-accent-brand">
            OWNER&apos;S MANUALS
          </p>
          <h1 className="mt-4 max-w-3xl font-serif text-3xl font-bold leading-tight md:text-5xl">
            Documentation for your CFMoto
          </h1>
          <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-white/70">
            Printed manuals ship in the document wallet of every new CFMoto. Can&apos;t find yours?
            The showroom keeps copies for every model we sell — call us or send an inquiry.
          </p>
        </div>
      </section>

      {/* ── Per-model grid ──────────────────────────────────────────────── */}
      <section aria-label="Models" className="py-12 md:py-16">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="overflow-hidden rounded-lg border border-white/10 bg-white/[0.02]">
                  <Skeleton className="aspect-[16/10] w-full rounded-none bg-white/10" />
                  <div className="space-y-3 p-6">
                    <Skeleton className="h-5 w-40 rounded-md bg-white/10" />
                    <Skeleton className="h-3 w-24 rounded-md bg-white/10" />
                    <Skeleton className="h-11 w-full rounded-md bg-white/10" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center rounded-lg border border-white/15 bg-white/[0.03] px-6 py-14 text-center">
              <TriangleAlert className="h-8 w-8 text-warn" aria-hidden />
              <h2 className="mt-3 font-serif text-xl font-semibold text-white">
                We couldn&apos;t load the model list
              </h2>
              <p className="mt-1 max-w-md text-sm text-white/60">{error} — please check your connection and try again.</p>
              <Button onClick={() => setRetry((r) => r + 1)} variant="outline" className={`mt-5 px-6 ${OUTLINE_DARK}`}>
                Try again
              </Button>
            </div>
          ) : models.length === 0 ? (
            <div className="flex flex-col items-center rounded-lg border border-white/15 bg-white/[0.03] px-6 py-14 text-center">
              <FileText className="h-8 w-8 text-white/40" aria-hidden />
              <h2 className="mt-3 font-serif text-xl font-semibold text-white">No models listed yet</h2>
              <p className="mt-1 max-w-md text-sm text-white/60">
                Our model list is being updated — please check back soon, or call the showroom and
                we&apos;ll arrange a copy of your manual.
              </p>
              <Button asChild className="mt-5 min-h-11 bg-accent-brand px-5 text-white hover:bg-accent-deep">
                <a href={SHOWROOM.phoneHref}>
                  <Phone className="h-4 w-4" aria-hidden /> {SHOWROOM.phone}
                </a>
              </Button>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {models.map((model) => (
                <ModelCard key={model.id} model={model} />
              ))}
            </div>
          )}
        </div>
      </section>
    </article>
  );
}

export default OwnersManualPage;
