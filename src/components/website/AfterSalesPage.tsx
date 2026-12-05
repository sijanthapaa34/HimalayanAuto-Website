'use client';

// After Sales page — dark ownership hub. The six service tiles are built from
// the backend's ServiceType enum (labels mapped locally), followed by a
// warranty band and the service-booking desk (SHOWROOM facts + shared dark
// inquiry form with subjectType 'service').

import {
  Car,
  ClipboardCheck,
  ChevronRight,
  Clock,
  Cog,
  MapPin,
  PackageOpen,
  Phone,
  ShieldCheck,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { ServiceType } from '@/lib/backend/types';
import { SHOWROOM } from '@/lib/site-identity';
import { Button } from '@/components/ui/button';
import { useApp } from '@/components/providers/AppProvider';
import { InquiryForm } from '@/components/website/InquiryForm';

const SERVICE_TILES: { type: ServiceType; label: string; text: string; icon: LucideIcon }[] = [
  {
    type: 'REGULAR_SERVICE',
    label: 'Regular service',
    text: 'Scheduled maintenance — oil, chain and tune-ups — that keeps your bike and your warranty intact.',
    icon: Wrench,
  },
  {
    type: 'REPAIR',
    label: 'Repairs',
    text: 'Mechanical and electrical fixes carried out with genuine CFMoto parts.',
    icon: Cog,
  },
  {
    type: 'WARRANTY_SERVICE',
    label: 'Warranty service',
    text: 'Warranty claims handled by our certified team, directly with the manufacturer.',
    icon: ShieldCheck,
  },
  {
    type: 'ACCIDENT_REPAIR',
    label: 'Accident repair',
    text: 'From damage assessment to a full restoration — we handle the paperwork too.',
    icon: Car,
  },
  {
    type: 'PRE_DELIVERY_INSPECTION',
    label: 'Pre-delivery inspection',
    text: 'A multi-point check before any bike leaves Buddha Chowk, so day one is worry-free.',
    icon: ClipboardCheck,
  },
  {
    type: 'PARTS_FITTING',
    label: 'Parts fitting',
    text: 'Genuine accessories and spare parts fitted by the technicians who know them best.',
    icon: PackageOpen,
  },
];

const scrollToBooking = () =>
  document.getElementById('service-booking')?.scrollIntoView({ behavior: 'smooth' });

export function AfterSalesPage() {
  const { navigate } = useApp();

  return (
    <article className="bg-ink text-white">
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="border-b border-white/10">
        <div className="mx-auto w-full max-w-7xl px-4 pb-12 pt-14 md:px-6 md:pb-16 md:pt-20">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-accent-brand">AFTER SALES</p>
          <h1 className="mt-4 max-w-3xl font-serif text-3xl font-bold leading-tight md:text-5xl">
            Service that keeps you riding.
          </h1>
          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-white/70">
            Sales, service and genuine parts under one roof at Buddha Chowk — booked by phone or in
            the form below, done by factory-trained technicians.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button
              onClick={scrollToBooking}
              className="min-h-12 bg-accent-brand px-8 font-mono text-sm font-bold uppercase tracking-[0.25em] text-white hover:bg-accent-deep"
            >
              Book a service
            </Button>
            <Button
              onClick={() => navigate({ page: 'owners-manual' })}
              variant="outline"
              className="min-h-12 border-white/25 bg-transparent px-8 font-mono text-sm font-bold uppercase tracking-[0.25em] text-white hover:bg-white/10 hover:text-white"
            >
              Owner&apos;s manuals <ChevronRight className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        </div>
      </section>

      {/* ── Service tiles — built from the backend ServiceType enum ─────── */}
      <section aria-label="Service types">
        <div className="mx-auto w-full max-w-7xl">
          <div className="grid gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
            {SERVICE_TILES.map((tile) => {
              const Icon = tile.icon;
              return (
                <div
                  key={tile.type}
                  className="group bg-ink p-6 outline-none transition-colors duration-300 focus-within:bg-white/[0.04] hover:bg-white/[0.04] md:p-8"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-md bg-accent-brand/15 text-accent-brand transition-colors duration-300 group-hover:bg-accent-brand/25">
                    <Icon className="h-5.5 w-5.5" strokeWidth={1.5} aria-hidden />
                  </span>
                  <h2 className="mt-5 font-mono text-sm font-bold uppercase tracking-[0.2em] text-white transition-colors duration-300 group-hover:text-accent-brand">
                    {tile.label}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-white/55 transition-colors duration-300 group-hover:text-white/75">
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
            <ShieldCheck className="h-10 w-10 shrink-0 text-white/90" strokeWidth={1.25} aria-hidden />
            <h2 className="max-w-md font-serif text-2xl font-semibold leading-snug text-white md:text-3xl">
              Manufacturer warranty on every new CFMoto
            </h2>
          </div>
          <p className="max-w-2xl text-sm leading-relaxed text-white/85 md:text-[15px]">
            Every new CFMoto ships with manufacturer warranty — confirm your coverage in the
            showroom.
          </p>
        </div>
      </section>

      {/* ── Service booking desk ────────────────────────────────────────── */}
      <section id="service-booking" className="scroll-mt-16">
        <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-14 md:px-6 md:py-20 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.3em] text-accent-brand">
              SERVICE DESK
            </p>
            <h2 className="mt-3 font-serif text-2xl font-bold md:text-3xl">Book your next service</h2>
            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-white/70">
              Call the desk, drop by, or send the form — describe the bike and the issue and the
              service team will confirm your slot.
            </p>

            <ul className="mt-8 space-y-4 text-sm text-white/80">
              <li className="flex gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                <span>{SHOWROOM.hours}</span>
              </li>
              <li className="flex gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                <a href={SHOWROOM.phoneHref} className="font-mono transition-colors hover:text-white">
                  {SHOWROOM.phone}
                </a>
              </li>
              <li className="flex gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                <span>{SHOWROOM.address}</span>
              </li>
            </ul>
          </div>

          <div className="rounded-lg border border-white/15 bg-white/[0.03] p-6 md:p-8">
            <InquiryForm
              tone="dark"
              subjectType="SERVICE_BOOKING"
              heading="Book a service visit"
              blurb="Describe the bike and the issue — the service desk will confirm your slot."
            />
          </div>
        </div>
      </section>
    </article>
  );
}

export default AfterSalesPage;
