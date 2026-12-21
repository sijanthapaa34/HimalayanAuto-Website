
'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import type { PublicWebsiteSettings } from '@/lib/backend/types';
import { absoluteUrl, PAGE_SEO, setPageMetadata } from '@/lib/seo';
import { showroomMapUrl, showroomPhoneHref } from '@/lib/site-identity';
import { Button } from '@/components/ui/button';
import { InquiryForm } from '@/components/website/InquiryForm';
import { API_BASE_URL } from '@/lib/backend/config';

type WebsiteSection = {
  id: string;
  key: string;
  title: string;
  body: string;
  imageUrl: string | null;
  ctaLabel: string | null;
  ctaView: string | null;
  sortOrder: number;
};

type SectionsResponse = {
  success: boolean;
  data: WebsiteSection[];
};

function InfoTile({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-line bg-white p-4">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-accent-brand/10 text-accent-deep">
        {icon}
      </span>
      <div className="min-w-0 text-sm">
        <p className="font-medium text-ink">{title}</p>
        {children}
      </div>
    </div>
  );
}

export function ContactPage({
  prefillProductId,
  settings,
}: {
  prefillProductId?: string;
  settings: PublicWebsiteSettings | null;
  initialPage?: unknown;
}) {
  const [sections, setSections] = useState<WebsiteSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const mapUrl = showroomMapUrl(settings?.address);

  const fetchSections = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/public/website/sections?page=CONTACT`,
        { cache: 'no-store' }
      );

      if (!response.ok) {
        throw new Error(`Failed to load Contact page (${response.status}).`);
      }

      const result: SectionsResponse = await response.json();

      if (!result.success || !Array.isArray(result.data)) {
        throw new Error('Invalid Contact page response.');
      }

      setSections(
        [...result.data].sort((a, b) => a.sortOrder - b.sortOrder)
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load Contact page.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSections();
  }, [fetchSections]);

  useEffect(() => {
    setPageMetadata({
      title: sections[0]?.title || PAGE_SEO.contact.title,
      description:
        sections[0]?.body?.slice(0, 160) ||
        PAGE_SEO.contact.description,
      url: absoluteUrl('/contact'),
      image: absoluteUrl('/images/og-cover.jpg'),
    });
  }, [sections]);

  return (
    <section className="py-14 md:py-20">
      <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-accent-brand">
          CONTACT
        </p>

        {loading ? (
          <p role="status" className="mt-3 text-sm text-[#687780]">
            Loading page content…
          </p>
        ) : null}

        {!loading && error ? (
          <div role="alert" className="mt-3 max-w-2xl text-sm text-[#687780]">
            <p>{error}</p>
            <Button
              variant="outline"
              onClick={() => void fetchSections()}
              className="mt-3 min-h-10"
            >
              Try again
            </Button>
          </div>
        ) : null}

        {/* Contact page sections */}
        {sections.length > 0 ? (
          <div className="mt-3 space-y-8">
            {sections.map((section) => (
              <div key={section.id} className="max-w-3xl">
                <h1 className="font-serif text-3xl font-bold text-ink md:text-4xl">
                  {section.title}
                </h1>

                <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#687780] md:text-base">
                  {section.body}
                </div>

                {section.imageUrl ? (
                  <img
                    src={section.imageUrl}
                    alt={section.title}
                    loading="lazy"
                    className="mt-5 max-h-[420px] w-full rounded-lg border border-line object-cover"
                  />
                ) : null}

                {section.ctaLabel ? (
                  <p className="mt-4 text-sm text-ink">
                    {section.ctaLabel}
                    {section.ctaView ? ` — ${section.ctaView}` : ''}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}

        {/* SEO fallback */}
        {sections.length === 0 ? (
          <div className="mt-3 max-w-2xl">
            <h1 className="font-serif text-3xl font-bold text-ink md:text-4xl">
              Contact Himalayan Auto Nexus
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#687780] md:text-base">
              Himalayan Auto Nexus is the authorized CFMOTO dealer and showroom
              at Buddha Chowk, Pokhara, Gandaki Province, Nepal. Visit us for
              CFMOTO motorcycle sales, genuine spare parts, accessories and
              after-sales service. Call{' '}
              <a href="tel:+97761540788" className="text-accent-strong underline">
                +977-61-540788
              </a>{' '}
              or use the form below — our team will get back to you.
            </p>
          </div>
        ) : null}

        <div className="mt-10 grid gap-8 lg:grid-cols-5">
          {/* Inquiry form */}
          <div className="rounded-lg border border-line bg-white p-6 md:p-8 lg:col-span-3">
            <InquiryForm
              tone="light"
              subjectType="GENERAL"
              heading="Send the showroom a message"
              blurb={
                prefillProductId
                  ? 'The public inquiry service cannot attach a product automatically. Please include the product name or SKU in your message.'
                  : "Tell us what you're looking for — a member of the sales team will call you back."
              }
            />
          </div>

          {/* Showroom contact details */}
          <div className="space-y-4 lg:col-span-2">
            {settings?.address ? (
              <InfoTile
                icon={<MapPin className="h-4.5 w-4.5" aria-hidden />}
                title="Visit us"
              >
                <p className="mt-0.5 text-[#3E4B54]">{settings.address}</p>
                {mapUrl ? (
                  <a
                    href={mapUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block font-medium text-accent-strong transition-colors hover:text-ink hover:underline"
                  >
                    Open in Google Maps
                  </a>
                ) : null}
              </InfoTile>
            ) : null}

            {settings?.phone ? (
              <InfoTile
                icon={<Phone className="h-4.5 w-4.5" aria-hidden />}
                title="Call us"
              >
                <a
                  href={showroomPhoneHref(settings.phone) ?? undefined}
                  className="mt-0.5 inline-block font-mono text-[#3E4B54] transition-colors hover:text-ink hover:underline"
                >
                  {settings.phone}
                </a>
              </InfoTile>
            ) : null}

            {settings?.email ? (
              <InfoTile
                icon={<Mail className="h-4.5 w-4.5" aria-hidden />}
                title="Email"
              >
                <a
                  href={`mailto:${settings.email}`}
                  className="mt-0.5 inline-block break-all text-[#3E4B54] transition-colors hover:text-ink hover:underline"
                >
                  {settings.email}
                </a>
              </InfoTile>
            ) : null}

            {!settings?.address && !settings?.phone && !settings?.email ? (
              <p className="text-sm text-[#687780]">
                Showroom contact details have not been published.
              </p>
            ) : null}
          </div>
        </div>

        {/* Map card */}
        {settings?.address ? (
          <div className="mt-8 flex flex-col items-center rounded-lg border border-line bg-mist p-8 text-center md:p-12">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white shadow-sm">
              <MapPin className="h-7 w-7 text-accent-strong" aria-hidden />
            </span>

            <p className="mt-4 max-w-md text-sm text-[#3E4B54] md:text-base">
              {settings.address}
            </p>

            {mapUrl ? (
              <Button
                asChild
                className="mt-5 min-h-11 bg-accent-brand px-6 text-ink hover:bg-accent-deep"
              >
                <a href={mapUrl} target="_blank" rel="noreferrer">
                  Open in Google Maps
                </a>
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export default ContactPage;
