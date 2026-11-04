'use client';

// Contact page: general inquiry form (col-span-3) + info card stack, and a
// "find us" map card that links out to Google Maps (no iframe embed).

import { type ReactNode } from 'react';
import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { SiteContentMap } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { InquiryForm } from '@/components/website/InquiryForm';

function InfoTile({
  icon,
  title,
  children,
  tone = 'accent',
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  tone?: 'accent' | 'whatsapp';
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-line bg-white p-4">
      <span
        className={
          tone === 'whatsapp'
            ? 'flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#46875c]/10 text-[#38704c]'
            : 'flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-accent-brand/10 text-accent-deep'
        }
      >
        {icon}
      </span>
      <div className="min-w-0 text-sm">
        <p className="font-medium text-ink">{title}</p>
        {children}
      </div>
    </div>
  );
}

export function ContactPage({ content }: { content: SiteContentMap }) {
  const waHref = `https://wa.me/${(content.showroom_whatsapp ?? '').replace(/[^\d]/g, '')}`;
  const telHref = `tel:${(content.showroom_phone ?? '').replace(/\s+/g, '')}`;

  return (
    <section className="py-14 md:py-20">
      <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-accent-brand">Contact</p>
        <h1 className="mt-2 font-serif text-3xl font-bold text-ink md:text-4xl">Contact us</h1>
        <p className="mt-3 max-w-2xl text-sm text-[#6f7578] md:text-base">
          Call, message or drop by Buddha Chowk — we&apos;re happy to help.
        </p>

        <div className="mt-10 grid gap-8 lg:grid-cols-5">
          {/* Form */}
          <div className="rounded-lg border border-line bg-white p-6 md:p-8 lg:col-span-3">
            <InquiryForm type="GENERAL" title="Send us a message" submitLabel="Send message" />
          </div>

          {/* Info stack */}
          <div className="space-y-4 lg:col-span-2">
            <InfoTile icon={<MapPin className="h-4.5 w-4.5" aria-hidden />} title="Visit us">
              <p className="mt-0.5 text-[#3a4045]">{content.showroom_address}</p>
              <a
                href={content.showroom_map_url}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-block font-medium text-accent-brand transition-colors hover:text-accent-deep hover:underline"
              >
                Get directions
              </a>
            </InfoTile>

            <InfoTile icon={<Phone className="h-4.5 w-4.5" aria-hidden />} title="Call us">
              <a
                href={telHref}
                className="mt-0.5 inline-block font-mono text-[#3a4045] transition-colors hover:text-ink hover:underline"
              >
                {content.showroom_phone}
              </a>
            </InfoTile>

            <InfoTile
              icon={<MessageCircle className="h-4.5 w-4.5" aria-hidden />}
              title="WhatsApp"
              tone="whatsapp"
            >
              <p className="mt-0.5 text-[#3a4045]">The fastest way to reach our sales team.</p>
              <Button asChild className="mt-2 min-h-11 bg-[#46875c] text-white hover:bg-[#38704c]">
                <a href={waHref} target="_blank" rel="noreferrer">
                  Message on WhatsApp
                </a>
              </Button>
            </InfoTile>

            <InfoTile icon={<Mail className="h-4.5 w-4.5" aria-hidden />} title="Email">
              <a
                href={`mailto:${content.showroom_email}`}
                className="mt-0.5 inline-block break-all text-[#3a4045] transition-colors hover:text-ink hover:underline"
              >
                {content.showroom_email}
              </a>
            </InfoTile>

            <InfoTile icon={<Clock className="h-4.5 w-4.5" aria-hidden />} title="Opening hours">
              <p className="mt-0.5 text-[#3a4045]">{content.showroom_hours}</p>
            </InfoTile>
          </div>
        </div>

        {/* Map card (links out — deliberately no iframe) */}
        <div className="mt-8 flex flex-col items-center rounded-lg border border-line bg-mist p-8 text-center md:p-12">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white shadow-sm">
            <MapPin className="h-7 w-7 text-accent-deep" aria-hidden />
          </span>
          <p className="mt-4 max-w-md text-sm text-[#3a4045] md:text-base">{content.showroom_address}</p>
          <Button asChild className="mt-5 min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep">
            <a href={content.showroom_map_url} target="_blank" rel="noreferrer">
              Open in Google Maps
            </a>
          </Button>
        </div>
      </div>
    </section>
  );
}
