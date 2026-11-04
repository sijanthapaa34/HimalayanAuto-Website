'use client';

// After Sales — service, warranty and workshop page (KTM-style dark theme).
// Every line of editorial copy and the image come from the dashboard-managed
// site content map (aftersales_* keys + workshop_hours); a section with an
// empty slot hides itself, so staff fully control what appears here.

import {
  Clock,
  Hammer,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import type { SiteContentMap } from '@/lib/types';
import { SafeImage } from '@/components/SafeImage';
import { Button } from '@/components/ui/button';
import { InquiryForm } from '@/components/website/InquiryForm';

const SERVICE_ICONS = [Wrench, ShieldCheck, Hammer, Navigation] as const;

export function AfterSalesPage({ content }: { content: SiteContentMap }) {
  const kicker = content.aftersales_kicker;
  const title = content.aftersales_title;
  const intro = content.aftersales_text;
  const image = content.aftersales_image;
  const warrantyTitle = content.aftersales_warranty_title;
  const warrantyText = content.aftersales_warranty_text;
  const bookingTitle = content.aftersales_booking_title;
  const bookingText = content.aftersales_booking_text;
  const hours = content.workshop_hours || content.showroom_hours;
  const phone = content.showroom_phone ?? '';
  const whatsapp = content.showroom_whatsapp ?? '';
  const address = content.showroom_address;
  const mapUrl = content.showroom_map_url;

  const services = [1, 2, 3, 4]
    .map((n) => ({
      title: content[`aftersales_service${n}_title`],
      text: content[`aftersales_service${n}_text`],
    }))
    .filter((s): s is { title: string; text?: string } => Boolean(s.title));

  const waText = encodeURIComponent(
    'Hello CFMoto Pokhara, I would like to book a service for my CFMoto.',
  );
  const waHref = `https://wa.me/${whatsapp.replace(/[^\d]/g, '')}?text=${waText}`;
  const telHref = `tel:${phone.replace(/\s+/g, '')}`;

  const scrollToBooking = () =>
    document.getElementById('service-booking')?.scrollIntoView({ behavior: 'smooth' });

  return (
    <article>
      {/* ── Dark hero ─────────────────────────────────────────────────── */}
      <section className="bg-ink text-white">
        <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 pb-12 pt-12 md:px-6 md:pb-16 md:pt-16 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-center lg:gap-14">
          <div>
            {kicker ? (
              <p className="font-mono text-xs uppercase tracking-[0.3em] text-accent-brand">
                {kicker}
              </p>
            ) : null}
            {title ? (
              <h1 className="mt-4 font-mono text-4xl font-bold uppercase leading-[0.95] tracking-tight break-words sm:text-5xl xl:text-6xl">
                {title}
              </h1>
            ) : null}
            {intro ? (
              <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-white/70">{intro}</p>
            ) : null}
            <div className="mt-9 flex flex-wrap gap-3">
              <Button
                onClick={scrollToBooking}
                className="min-h-12 rounded-none bg-accent-brand px-8 font-mono text-sm font-bold uppercase tracking-[0.25em] text-white hover:bg-accent-deep"
              >
                Book a service
              </Button>
              {whatsapp ? (
                <Button
                  asChild
                  variant="outline"
                  className="min-h-12 rounded-none border-white/25 bg-transparent px-8 font-mono text-sm font-bold uppercase tracking-[0.25em] text-white hover:border-accent-brand hover:bg-transparent hover:text-accent-brand"
                >
                  <a href={waHref} target="_blank" rel="noreferrer">
                    <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
                  </a>
                </Button>
              ) : null}
            </div>
          </div>
          {image ? (
            <SafeImage
              src={image}
              alt="Our workshop at Buddha Chowk"
              className="h-60 w-full rounded-lg border border-white/10 object-cover lg:h-80"
            />
          ) : null}
        </div>
      </section>

      {/* ── Workshop services — hairline grid ─────────────────────────── */}
      {services.length > 0 ? (
        <section aria-label="Workshop services" className="bg-ink text-white">
          <div className="mx-auto w-full max-w-7xl px-4 pb-16 md:px-6 md:pb-20">
            <div className="grid gap-px overflow-hidden rounded-lg border border-white/10 bg-white/10 sm:grid-cols-2 xl:grid-cols-4">
              {services.map((s, i) => {
                const Icon = SERVICE_ICONS[i % SERVICE_ICONS.length];
                return (
                  <div key={s.title} className="bg-ink p-6 md:p-8">
                    <Icon className="h-6 w-6 text-accent-brand" aria-hidden />
                    <h2 className="mt-5 font-mono text-sm font-bold uppercase tracking-[0.2em] text-white">
                      {s.title}
                    </h2>
                    {s.text ? (
                      <p className="mt-3 text-sm leading-relaxed text-white/60">{s.text}</p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ) : null}

      {/* ── Warranty band ─────────────────────────────────────────────── */}
      {warrantyTitle || warrantyText ? (
        <section className="bg-accent-brand text-white">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-12 md:flex-row md:items-center md:justify-between md:gap-10 md:px-6 md:py-14">
            {warrantyTitle ? (
              <h2 className="max-w-md font-mono text-2xl font-bold uppercase leading-tight tracking-tight md:text-3xl">
                {warrantyTitle}
              </h2>
            ) : null}
            {warrantyText ? (
              <p className="max-w-2xl text-sm leading-relaxed text-white/85 md:text-[15px]">
                {warrantyText}
              </p>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* ── Workshop info + service booking ───────────────────────────── */}
      <section id="service-booking" className="scroll-mt-16 bg-mist py-14 md:py-20">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.3em] text-accent-brand">
                Workshop
              </p>
              {bookingTitle ? (
                <h2 className="mt-3 font-serif text-3xl font-bold text-ink md:text-4xl">
                  {bookingTitle}
                </h2>
              ) : null}
              {bookingText ? (
                <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-[#3a4045]">
                  {bookingText}
                </p>
              ) : null}

              <ul className="mt-8 space-y-4 text-sm text-ink">
                {hours ? (
                  <li className="flex gap-2.5">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                    <span>{hours}</span>
                  </li>
                ) : null}
                {phone ? (
                  <li className="flex gap-2.5">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                    <a href={telHref} className="font-mono transition-colors hover:text-accent-deep">
                      {phone}
                    </a>
                  </li>
                ) : null}
                {whatsapp ? (
                  <li className="flex gap-2.5">
                    <MessageCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand"
                      aria-hidden
                    />
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noreferrer"
                      className="transition-colors hover:text-accent-deep"
                    >
                      WhatsApp the workshop
                    </a>
                  </li>
                ) : null}
                {address ? (
                  <li className="flex gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                    <span>{address}</span>
                  </li>
                ) : null}
                {mapUrl ? (
                  <li className="flex gap-2.5">
                    <Navigation
                      className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand"
                      aria-hidden
                    />
                    <a
                      href={mapUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="transition-colors hover:text-accent-deep"
                    >
                      Get directions
                    </a>
                  </li>
                ) : null}
              </ul>
            </div>

            <div className="rounded-lg border border-line bg-white p-6 md:p-8">
              <InquiryForm
                type="GENERAL"
                refSlug="service-booking"
                refLabel="Service booking"
                submitLabel="Request booking"
              />
            </div>
          </div>
        </div>
      </section>
    </article>
  );
}
