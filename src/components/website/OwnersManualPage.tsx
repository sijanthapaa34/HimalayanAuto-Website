'use client';

// Owner's Manual page — light page that groups the live CFMoto lineup by
// model. The backend has no manual-document store (documented limitation), so
// each model card states that manuals are issued with the vehicle at delivery
// and offers two real paths to get one: call the showroom, or ask via the
// inquiry desk on the contact page.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { FileText, Phone, TriangleAlert } from 'lucide-react';
import { assetUrl } from '@/lib/backend/client';
import type { PublicMotorcycleCard } from '@/lib/backend/types';
import { websiteService } from '@/lib/backend/services';
import type { PublicWebsiteSettings } from '@/lib/backend/types';
import { showroomPhoneHref } from '@/lib/site-identity';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { SafeImage } from '@/components/SafeImage';
import { useApp } from '@/components/providers/AppProvider';

const OUTLINE_LIGHT =
  'min-h-11 border-line bg-white text-ink hover:bg-accent-wash hover:text-ink';

function ModelCard({ model, phone }: { model: PublicMotorcycleCard; phone: string | null }) {
  const { navigate } = useApp();
  return (
    <figure className="group flex h-full flex-col overflow-hidden rounded-lg border border-line bg-white shadow-sm outline-none transition-colors duration-300 focus-within:border-accent-brand hover:border-accent-brand hover:bg-accent-wash/40">
      <SafeImage
        src={assetUrl(model.images[0] ?? null)}
        alt={`${model.brand ?? 'CFMoto'} ${model.model ?? ''}`}
        className="aspect-[16/10] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
      />
      <figcaption className="flex flex-1 flex-col p-5 md:p-6">
        <h2 className="font-serif text-lg font-semibold leading-snug text-ink md:text-xl">
          {model.model ?? 'CFMoto'}
        </h2>
        <p className="mt-1.5 font-mono text-xs uppercase tracking-[0.25em] text-ink/65">
          {model.year ?? ''} · {model.brand ?? 'CFMoto'}
        </p>
        <p className="mt-3 text-sm leading-relaxed text-ink/65">
          Owner&apos;s manuals are issued with the vehicle at delivery.
        </p>
        <div className="mt-auto flex flex-wrap gap-2.5 pt-5">
          {phone ? <Button asChild className="min-h-11 bg-accent-brand px-4 text-ink hover:bg-accent-deep">
            <a href={showroomPhoneHref(phone) ?? undefined}><Phone className="h-4 w-4" aria-hidden /> Call the showroom</a>
          </Button> : null}
          <Button variant="outline" onClick={() => navigate({ page: 'contact' })} className={OUTLINE_LIGHT}>
            Ask via inquiry
          </Button>
        </div>
      </figcaption>
    </figure>
  );
}

export function OwnersManualPage({ settings }: { settings: PublicWebsiteSettings | null }) {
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
    <article className="bg-page text-ink">
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="border-b border-line bg-mist">
        <div className="mx-auto w-full max-w-7xl px-4 pb-12 pt-14 md:px-6 md:pb-14 md:pt-20">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-accent-strong">
            OWNER&apos;S MANUALS
          </p>
          <h1 className="mt-4 max-w-3xl font-serif text-3xl font-bold leading-tight md:text-5xl">
            Documentation for your CFMoto
          </h1>
          <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-ink/70">
            The backend currently publishes motorcycle listings but does not provide owner-manual
            documents for download. Contact the showroom to ask about a specific model.
          </p>
        </div>
      </section>

      {/* ── Per-model grid ──────────────────────────────────────────────── */}
      <section aria-label="Models" className="py-12 md:py-16">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="overflow-hidden rounded-lg border border-line bg-white">
                  <Skeleton className="aspect-[16/10] w-full rounded-none bg-accent-wash" />
                  <div className="space-y-3 p-6">
                    <Skeleton className="h-5 w-40 rounded-md bg-accent-wash" />
                    <Skeleton className="h-3 w-24 rounded-md bg-accent-wash" />
                    <Skeleton className="h-11 w-full rounded-md bg-accent-wash" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center rounded-lg border border-line bg-white px-6 py-14 text-center shadow-sm">
              <TriangleAlert className="h-8 w-8 text-warn" aria-hidden />
              <h2 className="mt-3 font-serif text-xl font-semibold text-ink">
                We couldn&apos;t load the model list
              </h2>
              <p className="mt-1 max-w-md text-sm text-ink/60">{error} — please check your connection and try again.</p>
              <Button onClick={() => setRetry((r) => r + 1)} variant="outline" className={`mt-5 px-6 ${OUTLINE_LIGHT}`}>
                Try again
              </Button>
            </div>
          ) : models.length === 0 ? (
            <div className="flex flex-col items-center rounded-lg border border-line bg-white px-6 py-14 text-center shadow-sm">
              <FileText className="h-8 w-8 text-ink/50" aria-hidden />
              <h2 className="mt-3 font-serif text-xl font-semibold text-ink">No models listed yet</h2>
              <p className="mt-1 max-w-md text-sm text-ink/60">No published motorcycle listings are available.</p>
              {settings?.phone ? <Button asChild className="mt-5 min-h-11 bg-accent-brand px-5 text-ink hover:bg-accent-deep">
                <a href={showroomPhoneHref(settings.phone) ?? undefined}><Phone className="h-4 w-4" aria-hidden /> {settings.phone}</a>
              </Button> : null}
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {models.map((model) => (
                <ModelCard key={model.id} model={model} phone={settings?.phone ?? null} />
              ))}
            </div>
          )}
        </div>
      </section>
    </article>
  );
}

export default OwnersManualPage;
