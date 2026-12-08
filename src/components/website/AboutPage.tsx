'use client';

// About page — static dealership story. Identity copy lives in
// src/lib/site-identity.ts because the Spring backend has no admin API to
// author pages (documented backend limitation). Ends with the showroom
// contact card and the shared light inquiry form on a pale-sky band.

import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { SHOWROOM } from '@/lib/site-identity';
import { Button } from '@/components/ui/button';
import { useApp } from '@/components/providers/AppProvider';
import { SafeImage } from '@/components/SafeImage';
import { InquiryForm } from '@/components/website/InquiryForm';

// Modest, real facts only — no invented numbers.
const STATS: { value: string; label: string }[] = [
  { value: '3', label: 'role teams — sales, service & admin' },
  { value: '6', label: 'days a week, open at Buddha Chowk' },
  { value: '100%', label: 'genuine CFMoto parts' },
];

export function AboutPage() {
  const { navigate } = useApp();

  return (
    <>
      {/* Hero — pale-sky band */}
      <section className="border-b border-line bg-mist py-16 text-ink md:py-20">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-accent-strong">
            ABOUT THE SHOWROOM
          </p>
          <h1 className="mt-3 max-w-3xl font-serif text-3xl font-bold md:text-5xl">
            Riding the Himalayas, together.
          </h1>
          <div className="mt-5 h-0.5 w-12 rounded-full bg-accent-brand" aria-hidden />
        </div>
      </section>

      {/* Body copy + showroom photo */}
      <section className="py-14 md:py-20">
        <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 md:grid-cols-2 md:px-6">
          <div>
            <p className="font-serif text-lg leading-relaxed text-ink">
              Himalayan Auto Nexus is the authorized CFMoto showroom for Pokhara, serving riders
              across Gandaki Province from Buddha Chowk.
            </p>
            <p className="mt-4 text-[15px] leading-relaxed text-[#3E4B54]">
              New bikes, servicing and genuine spare parts — all under one roof. Whether you&apos;re
              commuting the lakeside roads or touring the high passes, the team that sells you the
              machine is the same team that keeps it running.
            </p>
            <p className="mt-4 text-[15px] leading-relaxed text-[#3E4B54]">
              Our technicians are factory-trained and every service follows the CFMoto workshop
              process, so your manufacturer warranty stays valid — from the first oil change to the
              last bolt.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button
                onClick={() => navigate({ page: 'motorcycles' })}
                className="min-h-11 bg-accent-brand px-5 text-ink hover:bg-accent-deep"
              >
                Explore the lineup
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate({ page: 'contact' })}
                className="min-h-11 border-line bg-transparent text-ink hover:bg-accent-wash hover:text-ink"
              >
                Send us a message
              </Button>
            </div>
          </div>

          <div>
            <SafeImage
              src="/images/showroom.png"
              alt="Inside the Himalayan Auto Nexus showroom"
              className="aspect-[4/3] w-full rounded-lg border border-line object-cover"
            />
          </div>
        </div>
      </section>

      {/* Pale-sky band: real static facts + contact card + inquiry desk */}
      <section className="border-t border-line bg-mist py-14 text-ink md:py-16">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          {/* Stats strip */}
          <div className="grid grid-cols-3 gap-3 border-b border-line pb-10">
            {STATS.map((s) => (
              <div key={s.label} className="rounded-lg border border-line bg-white p-4 text-center shadow-sm md:p-6">
                <p className="font-mono text-2xl font-bold text-ink md:text-3xl">{s.value}</p>
                <p className="mt-1.5 text-xs leading-snug text-ink/55 md:text-[13px]">{s.label}</p>
              </div>
            ))}
          </div>

          <div className="mt-12 grid gap-10 lg:grid-cols-2 lg:gap-14">
            {/* Showroom contact card */}
            <div>
              <h2 className="font-serif text-2xl font-semibold md:text-3xl">Visit our showroom</h2>
              <ul className="mt-6 space-y-4 text-sm text-ink/80">
                <li className="flex gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" aria-hidden />
                  <span>{SHOWROOM.address}</span>
                </li>
                <li className="flex gap-3">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" aria-hidden />
                  <span>{SHOWROOM.hours}</span>
                </li>
                <li className="flex gap-3">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" aria-hidden />
                  <a href={SHOWROOM.phoneHref} className="font-mono transition-colors hover:text-accent-strong">
                    {SHOWROOM.phone}
                  </a>
                </li>
                <li className="flex gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" aria-hidden />
                  <a
                    href={`mailto:${SHOWROOM.email}`}
                    className="break-all transition-colors hover:text-accent-strong"
                  >
                    {SHOWROOM.email}
                  </a>
                </li>
              </ul>
              <Button asChild variant="outline" className="mt-6 min-h-11 border-line bg-white text-ink hover:bg-accent-wash hover:text-ink">
                <a href={SHOWROOM.mapUrl} target="_blank" rel="noreferrer">
                  Get directions
                </a>
              </Button>
            </div>

            {/* Inquiry desk */}
            <div className="rounded-lg border border-line bg-white p-6 shadow-sm md:p-8">
              <InquiryForm tone="light" subjectType="general" />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export default AboutPage;
