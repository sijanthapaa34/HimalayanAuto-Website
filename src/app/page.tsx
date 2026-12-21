// Himalayan Auto Nexus — public website.
//
// Architecture (three projects, one backend):
//   Staff (separate staff management app) → Spring Boot backend → this site.
//   This surface is presentation-only: it renders staff-published content
//   via the backend's public APIs and submits customer inquiries / test
//   ride requests. It contains no staff management functionality.
//
// This module is a server component so that crawler-visible structured
// data (Schema.org JSON-LD built from live, staff-published content) is
// emitted directly into the initial HTML; the interactive application
// shell below is a client component and renders as before.

import { AppProvider } from '@/components/providers/AppProvider';
import { WebsiteApp } from '@/components/website/WebsiteApp';
import { fetchHomeBundle } from '@/lib/backend/server';
import { buildHomeJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const home = await fetchHomeBundle();
  const jsonLd = buildHomeJsonLd(home);

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            // Escape "<" so product copy can never break out of the script tag.
            __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
          }}
        />
      )}
      <AppProvider>
        <WebsiteApp initialHome={home} />
      </AppProvider>
    </>
  );
}
