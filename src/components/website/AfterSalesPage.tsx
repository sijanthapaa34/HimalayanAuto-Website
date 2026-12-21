'use client';

// After Sales page — soft-sky ownership hub. The six service tiles are built
// from the backend's ServiceType enum (labels mapped locally), followed by a
// warranty band and a service inquiry form. The public backend currently
// accepts inquiries here; it does not expose a service appointment endpoint.

import { useEffect } from 'react';
import {
  Car,
  ClipboardCheck,
  ChevronRight,
  Cog,
  MapPin,
  PackageOpen,
  Phone,
  ShieldCheck,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { PublicWebsiteSettings, ServiceType } from '@/lib/backend/types';
import { absoluteUrl, PAGE_SEO, setPageMetadata } from '@/lib/seo';
import { showroomPhoneHref } from '@/lib/site-identity';
import { Button } from '@/components/ui/button';
import { useApp } from '@/components/providers/AppProvider';
import { InquiryForm } from '@/components/website/InquiryForm';

const SERVICE_TILES: { type: ServiceType; label: string; text: string; icon: LucideIcon }[] = [
  {
    type: 'REGULAR_SERVICE',
    label: 'Regular service',
    text: 'Scheduled CFMOTO motorcycle maintenance — oil changes, chain lubrication, brake inspections and tune-ups — keeping your CFMOTO warranty intact.',
    icon: Wrench,
  },
  {
    type: 'REPAIR',
    label: 'Repairs',
    text: 'Mechanical and electrical CFMOTO motorcycle repairs carried out with genuine CFMOTO parts by factory-trained technicians.',
    icon: Cog,
  },
  {
    type: 'WARRANTY_SERVICE',
    label: 'Warranty service',
    text: 'CFMOTO warranty claims handled by our certified service team, directly with the manufacturer in Nepal.',
    icon: ShieldCheck,
  },
  {
    type: 'ACCIDENT_REPAIR',
    label: 'Accident repair',
    text: 'From CFMOTO damage assessment to full restoration — we handle the parts, the labour and the paperwork.',
    icon: Car,
  },
  {
    type: 'PRE_DELIVERY_INSPECTION',
    label: 'Pre-delivery inspection',
    text: 'A multi-point check before any CFMOTO motorcycle leaves Buddha Chowk, so your first day on the road is worry-free.',
    icon: ClipboardCheck,
  },
  {
    type: 'PARTS_FITTING',
    label: 'Parts fitting',
    text: 'Genuine CFMOTO spare parts and accessories fitted by the technicians who know them best — at the Himalayan Auto Nexus showroom, Pokhara.',
    icon: PackageOpen,
  },
];

const scrollToBooking = () =>
  document.getElementById('service-booking')?.scrollIntoView({ behavior: 'smooth' });

export function AfterSalesPage({ settings }: { settings: PublicWebsiteSettings | null }) {
  const { navigate } = useApp();

  // Sync client-side metadata when navigating to this page via the app shell.
  // The server-side metadata is set in src/app/[...segments]/page.tsx for
  // direct URL access; this effect ensures consistency for in-app navigation.
  useEffect(() => {
    setPageMetadata({
      title: PAGE_SEO['after-sales'].title,
      description: PAGE_SEO['after-sales'].description,
      url: absoluteUrl('/after-sales'),
      image: absoluteUrl('/images/og-cover.jpg'),
    });
  }, []);

  return (
    <article className="bg-page text-ink">
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="border-b border-line bg-mist">
        <div className="mx-auto w-full max-w-7xl px-4 pb-12 pt-14 md:px-6 md:pb-16 md:pt-20">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-accent-strong">AFTER SALES</p>
          <h1 className="mt-4 max-w-3xl font-serif text-3xl font-bold leading-tight md:text-5xl">
            CFMOTO Service Center — Pokhara
          </h1>
          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-ink/70">
            Servicing, repairs and genuine spare parts under one roof at Buddha Chowk — booked by phone or the form below, done by factory-trained technicians at Himalayan Auto Nexus.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button
              onClick={scrollToBooking}
              className="min-h-12 bg-accent-brand px-8 font-mono text-sm font-bold uppercase tracking-[0.25em] text-ink hover:bg-accent-deep"
            >
              Request service information
            </Button>
            <Button
              onClick={() => navigate({ page: 'owners-manual' })}
              variant="outline"
              className="min-h-12 border-line bg-white px-8 font-mono text-sm font-bold uppercase tracking-[0.25em] text-ink hover:bg-accent-wash hover:text-ink"
            >
              Owner&apos;s manuals <ChevronRight className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        </div>
      </section>

      {/* ── SEO content block — crawlable text targeting service/repair queries ── */}
      <section className="border-b border-line bg-white">
        <div className="mx-auto w-full max-w-7xl px-4 py-10 md:px-6 md:py-12">
          <div className="grid gap-6 text-sm leading-relaxed text-ink/70 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <h2 className="mb-2 font-semibold text-ink">CFMOTO Service Center in Pokhara</h2>
              <p>
                Himalayan Auto Nexus operates the authorized CFMOTO service center at Buddha Chowk,
                Pokhara. Our factory-trained technicians carry out regular servicing, mechanical
                repairs, electrical work and warranty claims for all CFMOTO motorcycle models sold in
                Nepal. CFMOTO service Nepal — handled right here in Pokhara.
              </p>
            </div>
            <div>
              <h2 className="mb-2 font-semibold text-ink">CFMOTO Motorcycle Maintenance Pokhara</h2>
              <p>
                Scheduled CFMOTO motorcycle maintenance keeps your warranty intact and your bike in
                peak condition. We service every model in the CFMOTO Nepal lineup — including the
                450NK, 450MT and 450SR — using genuine CFMOTO parts stocked on-site at the showroom.
              </p>
            </div>
            <div>
              <h2 className="mb-2 font-semibold text-ink">CFMOTO Motorcycle Repair Pokhara</h2>
              <p>
                From minor electrical fixes to full accident repair, Himalayan Auto Nexus handles all
                CFMOTO motorcycle repair work in Pokhara. CFMOTO servicing and after-sales support is
                available for every model. Bring your bike to Buddha Chowk or call
                +977-61-540788 to book a service slot.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Service tiles — built from the backend ServiceType enum ─────── */}
      <section aria-label="Service types">
        <div className="mx-auto w-full max-w-7xl">
          <div className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-3">
            {SERVICE_TILES.map((tile) => {
              const Icon = tile.icon;
              return (
                <div
                  key={tile.type}
                  className="group bg-white p-6 outline-none transition-colors duration-300 focus-within:bg-accent-wash/60 hover:bg-accent-wash/60 md:p-8"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-md bg-accent-brand/25 text-accent-strong transition-colors duration-300 group-hover:bg-accent-brand/40">
                    <Icon className="h-5.5 w-5.5" strokeWidth={1.5} aria-hidden />
                  </span>
                  <h2 className="mt-5 font-mono text-sm font-bold uppercase tracking-[0.2em] text-ink transition-colors duration-300 group-hover:text-accent-strong">
                    {tile.label}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-ink/60 transition-colors duration-300 group-hover:text-ink/80">
                    {tile.text}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Warranty band ───────────────────────────────────────────────── */}
      <section className="bg-accent-brand">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-start gap-4 px-4 py-10 md:flex-row md:items-center md:justify-between md:gap-10 md:px-6 md:py-12">
          <div className="flex items-center gap-4">
            <ShieldCheck className="h-10 w-10 shrink-0 text-ink/80" strokeWidth={1.25} aria-hidden />
            <h2 className="max-w-md font-serif text-2xl font-semibold leading-snug text-ink md:text-3xl">
              Manufacturer warranty on every new CFMOTO
            </h2>
          </div>
          <p className="max-w-2xl text-sm leading-relaxed text-ink/75 md:text-[15px]">
            Every new CFMOTO motorcycle ships with manufacturer warranty — confirm your coverage
            with our team at the Himalayan Auto Nexus showroom, Buddha Chowk, Pokhara.
          </p>
        </div>
      </section>

      {/* ── Service booking desk ────────────────────────────────────────── */}
      <section id="service-booking" className="scroll-mt-16">
        <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-14 md:px-6 md:py-20 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.3em] text-accent-strong">
              SERVICE DESK
            </p>
            <h2 className="mt-3 font-serif text-2xl font-bold md:text-3xl">Send a service inquiry</h2>
            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-ink/70">
              Describe the motorcycle and the service you need. This form submits an inquiry to the
              showroom; it does not create or confirm an appointment.
            </p>

            <ul className="mt-8 space-y-4 text-sm text-ink/80">
              {settings?.phone ? <li className="flex gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" aria-hidden />
                <a href={showroomPhoneHref(settings.phone) ?? undefined} className="font-mono transition-colors hover:text-accent-strong">
                  {settings.phone}
                </a>
              </li> : null}
              {settings?.address ? <li className="flex gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" aria-hidden />
                <span>{settings.address}</span>
              </li> : null}
            </ul>
          </div>

          <div className="rounded-lg border border-line bg-white p-6 shadow-sm md:p-8">
            <InquiryForm
              tone="light"
              subjectType="SERVICE_BOOKING"
              heading="Request service information"
              blurb="Describe the motorcycle and the service you need. The showroom will follow up on your inquiry."
            />
          </div>
        </div>
      </section>
    </article>
  );
}

export default AfterSalesPage;
