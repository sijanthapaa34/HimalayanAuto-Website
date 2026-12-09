'use client';

// Top-level public website shell: sticky soft-sky glass header with client-
// side navigation, page switch and footer. Every page fetches its own data
// from the Spring backend, so the shell itself never loads anything —
// dealership identity (address, phone, hours) is static, see
// src/lib/site-identity.ts. The old Prisma content-map / announcement-bar
// system is gone.

import { useCallback, useEffect, useState } from 'react';
import { Clock, Mail, MapPin, Menu, Phone, X } from 'lucide-react';
import type { WebsiteRoute } from '@/lib/types';
import { SHOWROOM } from '@/lib/site-identity';
import { BrandMark } from '@/components/brand/BrandMark';
import { useApp } from '@/components/providers/AppProvider';
import { websiteService } from '@/lib/backend/services';
import type { PublicWebsiteSettings } from '@/lib/backend/types';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { AboutPage } from '@/components/website/AboutPage';
import { ContactPage } from '@/components/website/ContactPage';
import { HomePage } from '@/components/website/HomePage';
import { MotorcycleDetailPage } from '@/components/website/MotorcycleDetailPage';
import { MotorcyclesPage } from '@/components/website/MotorcyclesPage';
import { CatalogMenu, type MenuVariant } from '@/components/website/CatalogMenu';
import { ProductsPage } from '@/components/website/ProductsPage';
import { ProductDetailPage } from '@/components/website/ProductDetailPage';
import { TestRidePage } from '@/components/website/TestRidePage';
import { AfterSalesPage } from '@/components/website/AfterSalesPage';
import { OwnersManualPage } from '@/components/website/OwnersManualPage';

const NAV_ITEMS: { label: string; page: WebsiteRoute['page'] }[] = [
  { label: 'Models', page: 'motorcycles' },
  { label: 'Accessories', page: 'accessories' },
  { label: 'Spare Parts', page: 'parts' },
  { label: 'After Sales', page: 'after-sales' },
  { label: 'About', page: 'about' },
  { label: 'Contact', page: 'contact' },
];

const FOOTER_LINKS: { label: string; page: WebsiteRoute['page'] }[] = [
  { label: 'Models', page: 'motorcycles' },
  { label: 'Accessories', page: 'accessories' },
  { label: 'Spare Parts', page: 'parts' },
  { label: 'After Sales', page: 'after-sales' },
  { label: "Owner's Manual", page: 'owners-manual' },
  { label: 'Test Ride', page: 'test-ride' },
  { label: 'About', page: 'about' },
  { label: 'Contact', page: 'contact' },
];

/** Nav items that open a dark selector panel instead of navigating. */
const menuVariantFor = (page: WebsiteRoute['page']): MenuVariant | null =>
  page === 'motorcycles' ? 'models' : page === 'accessories' ? 'accessories' : page === 'parts' ? 'parts' : null;

const DEFAULT_TITLES: Record<string, string> = {
  home: 'Himalayan Auto Nexus — Authorized CFMoto Showroom in Pokhara',
  motorcycles: 'Models — Himalayan Auto Nexus',
  'motorcycle-detail': 'Models — Himalayan Auto Nexus',
  accessories: 'Accessories — Himalayan Auto Nexus',
  parts: 'Spare Parts — Himalayan Auto Nexus',
  'product-detail': 'Product — Himalayan Auto Nexus',
  'after-sales': 'After Sales — Himalayan Auto Nexus',
  'owners-manual': "Owner's Manual — Himalayan Auto Nexus",
  about: 'About us — Himalayan Auto Nexus',
  'test-ride': 'Book a test ride — Himalayan Auto Nexus',
  contact: 'Contact — Himalayan Auto Nexus',
};

function LogoMark({ onHome }: { onHome: () => void }) {
  return (
    <button
      type="button"
      onClick={onHome}
      aria-label="Himalayan Auto Nexus — go to homepage"
      className="flex items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
    >
      <BrandMark tone="dark" />
    </button>
  );
}

function SiteFooter({ onNavigate }: { onNavigate: (route: WebsiteRoute) => void }) {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-auto bg-ink text-white/70">
      <div className="mx-auto w-full max-w-7xl px-4 py-12 md:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div>
            <LogoMark onHome={() => onNavigate({ page: 'home' })} />
            <p className="mt-4 max-w-xs text-sm leading-relaxed">
              {SHOWROOM.tagline} at Buddha Chowk, Pokhara.
            </p>
          </div>

          <nav aria-label="Footer quick links">
            <h2 className="font-mono text-xs uppercase tracking-[0.25em] text-white/60">Quick links</h2>
            <ul className="mt-4 space-y-2 text-sm">
              {FOOTER_LINKS.map((link) => (
                <li key={link.page}>
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: link.page })}
                    className="rounded text-left transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="font-mono text-xs uppercase tracking-[0.25em] text-white/60">Contact</h2>
            <ul className="mt-4 space-y-3 text-sm">
              <li className="flex gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                <span>{SHOWROOM.address}</span>
              </li>
              <li className="flex gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                <a href={SHOWROOM.phoneHref} className="transition-colors hover:text-white">
                  {SHOWROOM.phone}
                </a>
              </li>
              <li className="flex gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                <a
                  href={`mailto:${SHOWROOM.email}`}
                  className="break-all transition-colors hover:text-white"
                >
                  {SHOWROOM.email}
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-mono text-xs uppercase tracking-[0.25em] text-white/60">Hours</h2>
            <p className="mt-4 flex gap-2.5 text-sm">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
              <span>{SHOWROOM.hours}</span>
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto w-full max-w-7xl px-4 py-4 text-xs text-white/60 md:px-6">
          <p>© {year} {SHOWROOM.name}. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}

function renderPage(route: WebsiteRoute) {
  switch (route.page) {
    case 'home':
      return <HomePage />;
    case 'motorcycles':
      return <MotorcyclesPage key={`mc-${route.category ?? 'all'}`} initialCategory={route.category} />;
    case 'motorcycle-detail':
      return <MotorcycleDetailPage slug={route.slug ?? ''} />;
    case 'accessories':
      return <ProductsPage key={`acc-${route.category ?? 'all'}`} kind="ACCESSORY" initialCategory={route.category} />;
    case 'parts':
      return <ProductsPage key={`part-${route.category ?? 'all'}`} kind="PART" initialCategory={route.category} />;
    case 'product-detail':
      return <ProductDetailPage slug={route.slug ?? ''} />;
    case 'after-sales':
      return <AfterSalesPage />;
    case 'owners-manual':
      return <OwnersManualPage />;
    case 'about':
      return <AboutPage />;
    case 'test-ride':
      return <TestRidePage prefillUnitId={route.prefillUnitId} />;
    case 'contact':
      return <ContactPage key={route.productId ?? 'contact'} prefillProductId={route.productId} />;
    default:
      return <HomePage />;
  }
}

/**
 * Maintenance screen — shown when staff set sitePublished=false in the
 * staff management app (Website Management > Pages & Settings). Content
 * is a publication-state notice, NOT an uptime claim.
 */
function MaintenanceScreen({ settings }: { settings: PublicWebsiteSettings | null }) {
  const phone = settings?.phone ?? SHOWROOM.phone;
  return (
    <div className="flex min-h-screen flex-col bg-ink text-white">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-16 text-center">
        <BrandMark />
        <p className="mt-8 font-mono text-[11px] uppercase tracking-[0.3em] text-accent-brand md:text-xs">
          We&apos;ll be back shortly
        </p>
        <h1 className="mt-4 font-serif text-4xl font-bold md:text-5xl">
          The website is temporarily paused.
        </h1>
        <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/70">
          Our team is updating the showroom. The showroom itself is open as
          usual — call us and we will help you right away.
        </p>
        <a
          href={`tel:${phone.replace(/[^+\d]/g, '')}`}
          className="mt-8 inline-flex min-h-12 items-center gap-2.5 rounded-full bg-accent-brand px-7 text-sm font-semibold text-ink transition-colors hover:bg-accent-deep"
        >
          <Phone className="h-4 w-4" aria-hidden />
          {phone}
        </a>
      </div>
    </div>
  );
}

export function WebsiteApp() {
  const { route, navigate } = useApp();

  // Master publication switch managed by staff (Website Management module).
  // The public site renders a maintenance notice while the site is paused;
  // when the settings request fails the site still renders (fail-open).
  const [settings, setSettings] = useState<PublicWebsiteSettings | null>(null);
  useEffect(() => {
    let alive = true;
    websiteService
      .home()
      .then((home) => {
        if (alive) setSettings(home.settings);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const sitePaused = settings !== null && !settings.sitePublished;

  // Menu/chrome open-state, tagged with the route it was last interacted on.
  // Navigations that don't pass through the shell's own handlers (pages call
  // navigate() directly) simply read as closed — nothing needs resetting.
  const [openedFor, setOpenedFor] = useState<WebsiteRoute>(route);
  const [mobileOpenRaw, setMobileOpen] = useState(false);
  const [menuOpenRaw, setMenuOpen] = useState<MenuVariant | null>(null);
  const chromeCurrent = openedFor === route;
  const mobileOpen = chromeCurrent && mobileOpenRaw;
  const menuOpen = chromeCurrent ? menuOpenRaw : null;

  // Default titles + scroll restoration per page (detail pages override the
  // title themselves once their own data has loaded).
  useEffect(() => {
    document.title = DEFAULT_TITLES[route.page] ?? 'Himalayan Auto Nexus';
    window.scrollTo({ top: 0 });
  }, [route.page]);

  function isNavActive(page: WebsiteRoute['page']): boolean {
    if (route.page === page) return true;
    return page === 'motorcycles' && route.page === 'motorcycle-detail';
  }

  // Full navigation through the shell: chrome resets onto the destination.
  const go = useCallback(
    (r: WebsiteRoute) => {
      setOpenedFor(r);
      setMobileOpen(false);
      setMenuOpen(null);
      navigate(r);
    },
    [navigate],
  );

  // Models / Accessories / Spare Parts open the dark selector panel instead
  // of navigating; every other nav item navigates directly.
  const handleNavClick = useCallback(
    (page: WebsiteRoute['page']) => {
      const stale = openedFor !== route;
      setOpenedFor(route);
      setMobileOpen(false);
      const variant = menuVariantFor(page);
      if (variant) {
        setMenuOpen(stale ? variant : (cur) => (cur === variant ? null : variant));
        return;
      }
      setMenuOpen(null);
      navigate({ page });
    },
    [navigate, openedFor, route],
  );

  const toggleMobile = useCallback(() => {
    if (openedFor !== route) {
      // Chrome is stale — the button's visible state is "closed", so open it.
      setOpenedFor(route);
      setMobileOpen(true);
      setMenuOpen(null);
      return;
    }
    setMobileOpen((open) => !open);
  }, [openedFor, route]);

  if (sitePaused) return <MaintenanceScreen settings={settings} />;

  return (
    <div className="flex min-h-screen flex-col bg-page text-ink">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-ink/95 text-white backdrop-blur-md">
        <div className="relative mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 md:px-6">
          <LogoMark onHome={() => go({ page: 'home' })} />

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
            {NAV_ITEMS.map((item) => {
              const variant = menuVariantFor(item.page);
              // Exactly ONE item is highlighted at a time: while a catalog
              // panel is open only that panel's trigger reads active (the
              // current page's item yields — the panel overlays it anyway);
              // with no panel open the current page's item is active.
              const active = menuOpen !== null ? menuOpen === variant : isNavActive(item.page);
              return (
                <button
                  key={item.page}
                  type="button"
                  onClick={() => handleNavClick(item.page)}
                  aria-current={isNavActive(item.page) && !variant ? 'page' : undefined}
                  aria-expanded={variant ? menuOpen === variant : undefined}
                  aria-haspopup={variant ? 'dialog' : undefined}
                  className={cn(
                    'whitespace-nowrap rounded-md px-2.5 py-2 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent-brand xl:px-3',
                    active
                      ? 'bg-accent-brand/25 font-medium text-white ring-1 ring-inset ring-accent-brand/40'
                      : 'text-white/70 hover:bg-white/10 hover:text-white',
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5">
            <Button
              onClick={() => go({ page: 'test-ride' })}
              className="hidden min-h-11 rounded-md bg-accent-brand px-4 text-ink hover:bg-accent-deep sm:inline-flex"
            >
              Book Test Ride
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleMobile}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              className="text-white hover:bg-white/10 hover:text-white lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
            </Button>
          </div>

          {mobileOpen ? (
            <div className="absolute inset-x-0 top-full rounded-b-lg border border-t-0 border-line bg-page p-4 shadow-2xl lg:hidden">
              <nav className="space-y-1" aria-label="Mobile navigation">
                {NAV_ITEMS.map((item) => (
                  <button
                    key={item.page}
                    type="button"
                    onClick={() => handleNavClick(item.page)}
                    aria-current={isNavActive(item.page) && !menuVariantFor(item.page) ? 'page' : undefined}
                    className={cn(
                      'block w-full rounded-md px-3 py-2.5 text-left text-sm transition-colors',
                      (menuOpen !== null
                        ? menuOpen === menuVariantFor(item.page)
                        : isNavActive(item.page))
                        ? 'bg-accent-soft/80 font-medium text-ink'
                        : 'text-ink/70 hover:bg-accent-wash hover:text-ink',
                    )}
                  >
                    {item.label}
                  </button>
                ))}
                <div className="pt-2">
                  <Button
                    onClick={() => go({ page: 'test-ride' })}
                    className="min-h-11 w-full bg-accent-brand text-ink hover:bg-accent-deep"
                  >
                    Book Test Ride
                  </Button>
                </div>
              </nav>
            </div>
          ) : null}
        </div>

        <CatalogMenu
          variant={menuOpen ?? 'models'}
          open={menuOpen !== null}
          onClose={() => setMenuOpen(null)}
        />
      </header>

      <main className="flex-1">{renderPage(route)}</main>

      <SiteFooter onNavigate={go} />
    </div>
  );
}

export default WebsiteApp;
