
'use client';

import { useCallback, useEffect, useState } from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import type { PublicWebsiteSettings } from '@/lib/backend/types';
import { absoluteUrl, PAGE_SEO, setPageMetadata } from '@/lib/seo';
import { showroomMapUrl, showroomPhoneHref } from '@/lib/site-identity';
import { Button } from '@/components/ui/button';
import { useApp } from '@/components/providers/AppProvider';
import { SafeImage } from '@/components/SafeImage';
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

export function AboutPage({
  settings,
}: {
  settings: PublicWebsiteSettings | null;
  initialPage?: unknown;
}) {
  const { navigate } = useApp();
  const [sections, setSections] = useState<WebsiteSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const mapUrl = showroomMapUrl(settings?.address);

  const fetchSections = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/public/website/sections?page=ABOUT`,
        { cache: 'no-store' }
      );

      if (!response.ok) {
        throw new Error(`Failed to load About page (${response.status}).`);
      }

      const result: SectionsResponse = await response.json();

      if (!result.success || !Array.isArray(result.data)) {
        throw new Error('Invalid About page response.');
      }

      setSections(
        [...result.data].sort((a, b) => a.sortOrder - b.sortOrder)
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load About page.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSections();
  }, [fetchSections]);

  useEffect(() => {
    const firstSection = sections[0];

    setPageMetadata({
      title: firstSection?.title || PAGE_SEO.about.title,
      description: firstSection?.body?.slice(0, 160) || PAGE_SEO.about.description,
      url: absoluteUrl('/about'),
      image: absoluteUrl('/images/og-cover.jpg'),
    });
  }, [sections]);

  const handleSectionCta = (view: string | null) => {
    if (!view) return;

    switch (view.toLowerCase()) {
      case 'motorcycles':
        navigate({ page: 'motorcycles' });
        break;
      case 'contact':
        navigate({ page: 'contact' });
        break;
      default:
        navigate({ page: 'contact' });
    }
  };

  return (
    <>
      {/* Hero */}
      <section className="border-b border-line bg-mist py-16 text-ink md:py-20">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-accent-strong">
            ABOUT THE SHOWROOM
          </p>

          {loading ? (
            <p role="status" className="mt-3 text-sm">
              Loading page content…
            </p>
          ) : null}

          {!loading && error ? (
            <div role="alert" className="mt-3">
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

          {!loading && sections.length > 0 ? (
            <h1 className="mt-3 max-w-3xl font-serif text-3xl font-bold md:text-5xl">
              {sections[0].title}
            </h1>
          ) : null}

          {(!loading && sections.length === 0 && !error) || loading ? (
            <h1 className="mt-3 max-w-3xl font-serif text-3xl font-bold md:text-5xl">
              About Himalayan Auto Nexus
            </h1>
          ) : null}

          <div className="mt-5 h-0.5 w-12 rounded-full bg-accent-brand" aria-hidden />
        </div>
      </section>

      {/* SEO fallback */}
      {sections.length === 0 ? (
        <section className="bg-white py-10">
          <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
            <div className="grid gap-6 text-sm leading-relaxed text-ink/70 sm:grid-cols-2">
              <div>
                <h2 className="mb-2 font-semibold text-ink">
                  Himalayan Auto Nexus — Authorized CFMOTO Dealer in Pokhara
                </h2>
                <p>
                  Himalayan Auto Nexus is the authorized CFMOTO motorcycle
                  dealership at Buddha Chowk, Pokhara, Gandaki Province, Nepal.
                  We offer the full CFMOTO motorcycle lineup for sale, genuine
                  CFMOTO spare parts, riding accessories and after-sales
                  service and support.
                </p>
              </div>

              <div>
                <h2 className="mb-2 font-semibold text-ink">
                  CFMOTO Motorcycles Nepal — Sales, Parts &amp; Service
                </h2>
                <p>
                  As the CFMOTO dealer in Pokhara, Himalayan Auto Nexus stocks
                  street bikes, adventure bikes and sport bikes from the CFMOTO
                  Nepal lineup. Our technicians provide CFMOTO servicing,
                  repairs and warranty support at the showroom.
                </p>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* Website Sections */}
      {sections.length > 0 ? (
        <section className="py-14 md:py-20">
          <div className="mx-auto w-full max-w-7xl space-y-16 px-4 md:px-6">
            {sections.map((section, index) => (
              <div
                key={section.id}
                className={`grid items-center gap-10 md:grid-cols-2 ${
                  index % 2 === 1 ? 'md:[&>*:first-child]:order-2' : ''
                }`}
              >
                <div>
                  <h2 className="font-serif text-2xl font-semibold text-ink md:text-3xl">
                    {section.title}
                  </h2>

                  <div className="mt-5 whitespace-pre-line text-[15px] leading-relaxed text-[#3E4B54]">
                    {section.body}
                  </div>

                  {section.ctaLabel ? (
                    <Button
                      onClick={() => handleSectionCta(section.ctaView)}
                      className="mt-7 min-h-11 bg-accent-brand px-5 text-ink hover:bg-accent-deep"
                    >
                      {section.ctaLabel}
                    </Button>
                  ) : null}
                </div>

                {section.imageUrl ? (
                  <SafeImage
                      src={
                        section.imageUrl.startsWith('http')
                          ? section.imageUrl
                          : `${API_BASE_URL}${section.imageUrl.startsWith('/') ? '' : '/'}${section.imageUrl}`
                      }
                      alt={section.title}
                      className="aspect-[4/3] w-full rounded-lg border border-line object-cover"
                    />
                ) : (
                  <div className="flex aspect-[4/3] items-center justify-center rounded-lg border border-line bg-mist">
                    <span className="font-serif text-lg text-ink/40">
                      Himalayan Auto Nexus
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Default navigation */}
      <section className="border-t border-line py-10">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap gap-3 px-4 md:px-6">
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
      </section>

      {/* Showroom contact and inquiry */}
      <section className="border-t border-line bg-mist py-14 text-ink md:py-16">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
            <div>
              <h2 className="font-serif text-2xl font-semibold md:text-3xl">
                Visit our showroom
              </h2>

              <ul className="mt-6 space-y-4 text-sm text-ink/80">
                {settings?.address ? (
                  <li className="flex gap-3">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" aria-hidden />
                    <span>{settings.address}</span>
                  </li>
                ) : null}

                {settings?.phone ? (
                  <li className="flex gap-3">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" aria-hidden />
                    <a
                      href={showroomPhoneHref(settings.phone) ?? undefined}
                      className="font-mono transition-colors hover:text-accent-strong"
                    >
                      {settings.phone}
                    </a>
                  </li>
                ) : null}

                {settings?.email ? (
                  <li className="flex gap-3">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" aria-hidden />
                    <a
                      href={`mailto:${settings.email}`}
                      className="break-all transition-colors hover:text-accent-strong"
                    >
                      {settings.email}
                    </a>
                  </li>
                ) : null}
              </ul>

              {mapUrl ? (
                <Button
                  asChild
                  variant="outline"
                  className="mt-6 min-h-11 border-line bg-white text-ink hover:bg-accent-wash hover:text-ink"
                >
                  <a href={mapUrl} target="_blank" rel="noreferrer">
                    Get directions
                  </a>
                </Button>
              ) : null}

              {!settings?.address && !settings?.phone && !settings?.email ? (
                <p className="text-sm text-ink/65">
                  Showroom contact details have not been published.
                </p>
              ) : null}
            </div>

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
