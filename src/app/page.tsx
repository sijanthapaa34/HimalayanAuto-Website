'use client';

// Himalayan Auto Nexus — Unified Dealership Platform.
// One Next.js application, two integrated surfaces sharing a single central
// database through secure backend APIs:
//   • Website  — customer-facing presentation layer (public APIs only)
//   • Dashboard — staff management system (authenticated, RBAC-gated APIs)

import { AppProvider, useApp } from '@/components/providers/AppProvider';
import { WebsiteApp } from '@/components/website/WebsiteApp';
import { DashboardApp } from '@/components/dashboard/DashboardApp';

function SurfaceRoot() {
  const { surface } = useApp();
  return surface === 'dashboard' ? <DashboardApp /> : <WebsiteApp />;
}

export default function Home() {
  return (
    <AppProvider>
      <SurfaceRoot />
    </AppProvider>
  );
}
