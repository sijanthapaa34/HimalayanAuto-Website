'use client';

// Himalayan Auto Nexus — public website.
//
// Architecture (three projects, one backend):
//   Staff (separate staff management app) → Spring Boot backend → this site.
//   This surface is presentation-only: it renders staff-published content
//   via the backend's public APIs and submits customer inquiries / test
//   ride requests. It contains no staff management functionality.

import { AppProvider } from '@/components/providers/AppProvider';
import { WebsiteApp } from '@/components/website/WebsiteApp';

export default function Home() {
  return (
    <AppProvider>
      <WebsiteApp />
    </AppProvider>
  );
}
