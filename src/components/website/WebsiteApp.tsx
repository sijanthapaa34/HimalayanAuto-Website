'use client';

// Top-level public website shell: sticky soft-sky header with client-side
// navigation, page switch and footer. It shares the server-loaded homepage
// bundle, including current public showroom settings, with the page views.

import { useCallback, useEffect, useState } from 'react';
import { Mail, MapPin, Menu, Phone, X } from 'lucide-react';
import type { WebsiteRoute } from '@/lib/types';
import { SHOWROOM, showroomPhoneHref } from '@/lib/site-identity';
import { BrandMark } from '@/components/brand/BrandMark';
import { useApp } from '@/components/providers/AppProvider';
import { websiteService } from '@/lib/backend/services';
import type { PublicWebsiteHome, PublicWebsiteSettings } from '@/lib/backend/types';
import type {
  PublicMotorcycleCard,
  PublicMotorcycleDetail,
  PublicProductCard,
  PublicProductDetail,
} from '@/lib/backend/types';
import { absoluteUrl, PAGE_SEO, setPageMetadata } from '@/lib/seo';
import { routeHref } from '@/lib/website-routes';
import { RouteLink } from '@/components/website/RouteLink';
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



function LogoMark() {
  return (
    <RouteLink
      route={{ page: 'home' }}
      aria-label="Himalayan Auto Nexus — go to homepage"
      className="flex items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
    >
      <BrandMark tone="dark" />
    </RouteLink>
  );
}

function SiteFooter({
  settings,
}: {
  settings: PublicWebsiteSettings | null;
}) {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-auto bg-ink text-white/70">
      <div className="mx-auto w-full max-w-7xl px-4 py-12 md:px-6">
        <div className="grid gap-10 md:grid-cols-3">
          <div>
            <LogoMark />
            <p className="mt-4 max-w-xs text-sm leading-relaxed">
              {settings?.tagline || settings?.address || ''}
            </p>
          </div>

          <nav aria-label="Footer quick links">
            <h2 className="font-mono text-xs uppercase tracking-[0.25em] text-white/60">Quick links</h2>
            <ul className="mt-4 space-y-2 text-sm">
              {FOOTER_LINKS.map((link) => (
                <li key={link.page}>
                  <RouteLink
                    route={{ page: link.page }}
                    className="inline-block rounded text-left transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
                  >
                    {link.label}
                  </RouteLink>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="font-mono text-xs uppercase tracking-[0.25em] text-white/60">Contact</h2>
            <ul className="mt-4 space-y-3 text-sm">
              {settings?.address ? <li className="flex gap-2.5"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden /><span>{settings.address}</span></li> : null}
              {settings?.phone ? <li className="flex gap-2.5"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden /><a href={showroomPhoneHref(settings.phone) ?? undefined} className="transition-colors hover:text-white">{settings.phone}</a></li> : null}
              {settings?.email ? <li className="flex gap-2.5"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden /><a href={`mailto:${settings.email}`} className="break-all transition-colors hover:text-white">{settings.email}</a></li> : null}
            </ul>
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

function renderPage(
  route: WebsiteRoute,
  home: PublicWebsiteHome | null,
  homeLoading: boolean,
  homeError: string | null,
  retryHome: () => void,
  initialMotorcycles: PublicMotorcycleCard[] | null,
  initialProducts: PublicProductCard[] | null,
  initialMotorcycleDetail: PublicMotorcycleDetail | null,
  initialProductDetail: PublicProductDetail | null,
) {
  const settings = home?.settings ?? null;
  switch (route.page) {
    case 'home':
      return <HomePage home={home} loading={homeLoading} error={homeError} onRetry={retryHome} />;
    case 'motorcycles':
      return (
        <MotorcyclesPage
          key={`mc-${route.category ?? 'all'}`}
          initialCategory={route.category}
          initialListings={initialMotorcycles}
        />
      );
    case 'motorcycle-detail':
      return (
        <MotorcycleDetailPage
          slug={route.slug ?? ''}
          settings={settings}
          initialDetail={initialMotorcycleDetail}
          initialListings={initialMotorcycles}
        />
      );
    case 'accessories':
      return (
        <ProductsPage
          key={`acc-${route.category ?? 'all'}`}
          kind="ACCESSORY"
          initialCategory={route.category}
          initialItems={initialProducts}
        />
      );
    case 'parts':
      return (
        <ProductsPage
          key={`part-${route.category ?? 'all'}`}
          kind="PART"
          initialCategory={route.category}
          initialItems={initialProducts}
        />
      );
    case 'product-detail':
      return (
        <ProductDetailPage
          slug={route.slug ?? ''}
          settings={settings}
          initialProduct={initialProductDetail}
        />
      );
    case 'after-sales':
      return <AfterSalesPage settings={settings} />;
    case 'owners-manual':
      return <OwnersManualPage settings={settings} />;
    case 'about':
      return <AboutPage settings={settings}  />;
    case 'test-ride':
      return <TestRidePage prefillUnitId={route.prefillUnitId} settings={settings} />;
    case 'contact':
      return (
        <ContactPage
          key={route.productId ?? 'contact'}
          prefillProductId={route.productId}
          settings={settings}
        />
      );
    default:
      return <HomePage home={home} loading={homeLoading} error={homeError} onRetry={retryHome} />;
  }
}

/**
 * Maintenance screen — shown when staff set sitePublished=false in the
 * staff management app (Website Management > Pages & Settings). Content
 * is a publication-state notice, NOT an uptime claim.
 */
function MaintenanceScreen({ settings }: { settings: PublicWebsiteSettings | null }) {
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
          Website publishing is currently paused.
        </p>
        {settings?.phone ? (
          <a
            href={showroomPhoneHref(settings.phone) ?? undefined}
            className="mt-8 inline-flex min-h-12 items-center gap-2.5 rounded-full bg-accent-brand px-7 text-sm font-semibold text-ink transition-colors hover:bg-accent-deep"
          >
            <Phone className="h-4 w-4" aria-hidden />
            {settings.phone}
          </a>
        ) : null}
      </div>
    </div>
  );
}

export function WebsiteApp({
  initialHome,
  initialRoute = { page: 'home' },
  initialMotorcycles = null,
  initialProducts = null,
  initialMotorcycleDetail = null,
  initialProductDetail = null,
}: {
  initialHome: PublicWebsiteHome | null;
  initialRoute?: WebsiteRoute;
  initialMotorcycles?: PublicMotorcycleCard[] | null;
  initialProducts?: PublicProductCard[] | null;
  initialMotorcycleDetail?: PublicMotorcycleDetail | null;
  initialProductDetail?: PublicProductDetail | null;
}) {
  const { route, navigate } = useApp();

  const [home, setHome] = useState(initialHome);
  const [homeLoading, setHomeLoading] = useState(initialHome === null);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [homeRetry, setHomeRetry] = useState(0);

  // The server-rendered bundle is reused by the client shell and homepage.
  // If the server was unable to reach the backend, retry from the browser.
  useEffect(() => {
    if (home) return;
    let alive = true;
    websiteService.home()
      .then((bundle) => {
        if (alive) {
          setHome(bundle);
          if (!bundle) setHomeError('The backend returned no homepage content.');
        }
      })
      .catch((err) => {
        if (alive) setHomeError(err instanceof Error ? err.message : 'Failed to load homepage content.');
      })
      .finally(() => {
        if (alive) setHomeLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [home, homeRetry]);

  const retryHome = useCallback(() => {
    setHomeError(null);
    setHomeLoading(true);
    setHomeRetry((value) => value + 1);
  }, []);

  const settings = home?.settings ?? null;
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

  // Default titles + meta descriptions per view, synced as the visitor
  // navigates (detail and CMS pages set metadata from their own data). The
  // server route uses the same PAGE_SEO copy for direct requests and crawlers.
  useEffect(() => {
    if (
      route.page === 'motorcycle-detail' ||
      route.page === 'product-detail' ||
      route.page === 'about' ||
      route.page === 'contact'
    ) {
      return;
    }
    const categoryTitle = route.category
      ? route.category.split('-').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
      : null;
    const title = categoryTitle
      ? `${categoryTitle} — ${PAGE_SEO[route.page].title}`
      : PAGE_SEO[route.page].title;
    setPageMetadata({
      title,
      description: PAGE_SEO[route.page].description,
      url: absoluteUrl(routeHref(route).split('?')[0]),
      image: absoluteUrl('/images/og-cover.jpg'),
      indexable: route.page !== 'owners-manual',
    });
    window.scrollTo({ top: 0 });
  }, [route.page, route.category, route.entitySlug, route.slug, route.productType]);

  function isNavActive(page: WebsiteRoute['page']): boolean {
    if (route.page === page) return true;
    return page === 'motorcycles' && route.page === 'motorcycle-detail';
  }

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
          <LogoMark />

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
            {NAV_ITEMS.map((item) => {
              const variant = menuVariantFor(item.page);
              // Exactly ONE item is highlighted at a time: while a catalog
              // panel is open only that panel's trigger reads active (the
              // current page's item yields — the panel overlays it anyway);
              // with no panel open the current page's item is active.
              const active = menuOpen !== null ? menuOpen === variant : isNavActive(item.page);
              const className = cn(
                'whitespace-nowrap rounded-md px-2.5 py-2 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent-brand xl:px-3',
                active
                  ? 'bg-accent-brand/25 font-medium text-white ring-1 ring-inset ring-accent-brand/40'
                  : 'text-white/70 hover:bg-white/10 hover:text-white',
              );
              if (!variant) {
                return (
                  <RouteLink
                    key={item.page}
                    route={{ page: item.page }}
                    aria-current={isNavActive(item.page) ? 'page' : undefined}
                    className={className}
                  >
                    {item.label}
                  </RouteLink>
                );
              }
              return (
                <button
                  key={item.page}
                  type="button"
                  onClick={() => handleNavClick(item.page)}
                  aria-expanded={menuOpen === variant}
                  aria-haspopup="dialog"
                  className={className}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5">
            <Button
              asChild
              className="hidden min-h-11 rounded-md bg-accent-brand px-4 text-ink hover:bg-accent-deep sm:inline-flex"
            >
              <RouteLink route={{ page: 'test-ride' }}>Book Test Ride</RouteLink>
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
                {NAV_ITEMS.map((item) => {
                  const variant = menuVariantFor(item.page);
                  const className = cn(
                    'block w-full rounded-md px-3 py-2.5 text-left text-sm transition-colors',
                    (menuOpen !== null ? menuOpen === variant : isNavActive(item.page))
                      ? 'bg-accent-soft/80 font-medium text-ink'
                      : 'text-ink/70 hover:bg-accent-wash hover:text-ink',
                  );
                  if (variant) {
                    return (
                      <button
                        key={item.page}
                        type="button"
                        onClick={() => handleNavClick(item.page)}
                        aria-expanded={menuOpen === variant}
                        aria-haspopup="dialog"
                        className={className}
                      >
                        {item.label}
                      </button>
                    );
                  }
                  return (
                    <RouteLink
                      key={item.page}
                      route={{ page: item.page }}
                      aria-current={isNavActive(item.page) ? 'page' : undefined}
                      onClick={() => {
                        setMobileOpen(false);
                        setMenuOpen(null);
                      }}
                      className={className}
                    >
                      {item.label}
                    </RouteLink>
                  );
                })}
                <div className="pt-2">
                  <Button
                    asChild
                    className="min-h-11 w-full bg-accent-brand text-ink hover:bg-accent-deep"
                  >
                    <RouteLink
                      route={{ page: 'test-ride' }}
                      onClick={() => setMobileOpen(false)}
                    >
                      Book Test Ride
                    </RouteLink>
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

      <main className="flex-1">
        {renderPage(
          route,
          home,
          homeLoading,
          homeError,
          retryHome,
          initialMotorcycles,
          initialProducts,
          initialMotorcycleDetail,
          initialProductDetail,
        )}
      </main>

      <SiteFooter settings={settings} />
    </div>
  );
}

export default WebsiteApp;
