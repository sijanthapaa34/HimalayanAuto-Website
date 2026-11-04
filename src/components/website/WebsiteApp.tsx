'use client';

// Top-level public website shell: announcement bar, sticky charcoal header with
// client-side navigation, page switch and footer. Fetches the editable site
// content map once (with error / retry state).

import { useCallback, useEffect, useState } from 'react';
import {
  Clock,
  Facebook,
  Instagram,
  Mail,
  MapPin,
  Menu,
  Phone,
  TriangleAlert,
  UserCog,
  X,
} from 'lucide-react';
import { apiGet } from '@/lib/client-api';
import type { SiteContentMap, WebsiteRoute } from '@/lib/types';
import { useApp } from '@/components/providers/AppProvider';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { AboutPage } from '@/components/website/AboutPage';
import { ContactPage } from '@/components/website/ContactPage';
import { HomePage } from '@/components/website/HomePage';
import { MotorcycleDetailPage } from '@/components/website/MotorcycleDetailPage';
import { MotorcyclesPage } from '@/components/website/MotorcyclesPage';
import { CatalogMenu, type MenuVariant } from '@/components/website/CatalogMenu';
import { ProductDetailPage } from '@/components/website/ProductDetailPage';
import { ProductsPage } from '@/components/website/ProductsPage';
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
  home: 'CFMoto Pokhara — Authorized CFMoto Showroom in Pokhara',
  motorcycles: 'Models — CFMoto Pokhara',
  'motorcycle-detail': 'Models — CFMoto Pokhara',
  accessories: 'Accessories — CFMoto Pokhara',
  parts: 'Spare Parts — CFMoto Pokhara',
  'after-sales': 'After Sales — CFMoto Pokhara',
  'owners-manual': "Owner's Manual — CFMoto Pokhara",
  'product-detail': 'CFMoto Pokhara',
  about: 'About us — CFMoto Pokhara',
  'test-ride': 'Book a test ride — CFMoto Pokhara',
  contact: 'Contact — CFMoto Pokhara',
};

function LogoMark({ onHome }: { onHome: () => void }) {
  return (
    <button
      type="button"
      onClick={onHome}
      aria-label="CFMoto Pokhara — go to homepage"
      className="flex items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
    >
      <span className="font-mono text-base font-bold tracking-widest text-white">CFMOTO</span>
      <span className="rounded border border-accent-brand/50 px-1.5 py-0.5 font-mono text-[10px] tracking-[0.3em] text-accent-brand">
        POKHARA
      </span>
    </button>
  );
}

function WebsiteLoadingState() {
  return (
    <div aria-hidden className="mx-auto w-full max-w-7xl px-4 py-10 md:px-6 md:py-14">
      <Skeleton className="h-[440px] w-full rounded-lg md:h-[560px]" />
      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-72 rounded-lg" />
        ))}
      </div>
    </div>
  );
}

function LoadErrorPanel({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-24">
      <div className="mx-auto flex max-w-md flex-col items-center rounded-lg border border-line bg-mist p-8 text-center">
        <TriangleAlert className="h-8 w-8 text-warn" aria-hidden />
        <h1 className="mt-3 font-serif text-xl font-semibold text-ink">We couldn&apos;t load the site</h1>
        <p className="mt-1 text-sm text-[#6f7578]">{message} — please check your connection and try again.</p>
        <Button
          onClick={onRetry}
          className="mt-5 min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep"
        >
          Try again
        </Button>
      </div>
    </div>
  );
}

function SiteFooter({
  content,
  onNavigate,
  onStaff,
}: {
  content: SiteContentMap;
  onNavigate: (route: WebsiteRoute) => void;
  onStaff: () => void;
}) {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-auto bg-ink text-white/70">
      <div className="mx-auto w-full max-w-7xl px-4 py-12 md:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div>
            <LogoMark onHome={() => onNavigate({ page: 'home' })} />
            <p className="mt-4 max-w-xs text-sm leading-relaxed">
              The authorized CFMoto showroom at Buddha Chowk-10, Pokhara.
            </p>
            <div className="mt-4 flex gap-2">
              {content.social_facebook ? (
                <a
                  href={content.social_facebook}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="CFMoto Pokhara on Facebook"
                  className="flex h-9 w-9 items-center justify-center rounded-md border border-white/15 text-white/70 transition-colors hover:border-accent-brand hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
                >
                  <Facebook className="h-4 w-4" aria-hidden />
                </a>
              ) : null}
              {content.social_instagram ? (
                <a
                  href={content.social_instagram}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="CFMoto Pokhara on Instagram"
                  className="flex h-9 w-9 items-center justify-center rounded-md border border-white/15 text-white/70 transition-colors hover:border-accent-brand hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
                >
                  <Instagram className="h-4 w-4" aria-hidden />
                </a>
              ) : null}
            </div>
          </div>

          <nav aria-label="Footer quick links">
            <h2 className="font-mono text-xs uppercase tracking-[0.25em] text-white/50">Quick links</h2>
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
            <h2 className="font-mono text-xs uppercase tracking-[0.25em] text-white/50">Contact</h2>
            <ul className="mt-4 space-y-3 text-sm">
              <li className="flex gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                <span>{content.showroom_address}</span>
              </li>
              <li className="flex gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                <a
                  href={`tel:${(content.showroom_phone ?? '').replace(/\s+/g, '')}`}
                  className="transition-colors hover:text-white"
                >
                  {content.showroom_phone}
                </a>
              </li>
              <li className="flex gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                <a
                  href={`mailto:${content.showroom_email}`}
                  className="break-all transition-colors hover:text-white"
                >
                  {content.showroom_email}
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-mono text-xs uppercase tracking-[0.25em] text-white/50">Hours</h2>
            <p className="mt-4 flex gap-2.5 text-sm">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
              <span>{content.showroom_hours}</span>
            </p>
            {content.footer_note ? (
              <p className="mt-4 text-xs leading-relaxed text-white/50">{content.footer_note}</p>
            ) : null}
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-white/50 md:px-6">
          <p>© {year} CFMoto Pokhara. All rights reserved.</p>
          <button
            type="button"
            onClick={onStaff}
            className="rounded font-medium text-accent-brand transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
          >
            Staff Portal
          </button>
        </div>
      </div>
    </footer>
  );
}

function renderPage(route: WebsiteRoute, content: SiteContentMap) {
  switch (route.page) {
    case 'home':
      return <HomePage content={content} />;
    case 'motorcycles':
      return <MotorcyclesPage key={`mc-${route.category ?? 'all'}`} initialCategory={route.category} />;
    case 'motorcycle-detail':
      return <MotorcycleDetailPage slug={route.slug ?? ''} content={content} />;
    case 'accessories':
      return <ProductsPage key={`acc-${route.category ?? 'all'}`} kind="ACCESSORY" initialCategory={route.category} />;
    case 'parts':
      return <ProductsPage key={`part-${route.category ?? 'all'}`} kind="PART" initialCategory={route.category} />;
    case 'product-detail':
      return <ProductDetailPage slug={route.slug ?? ''} content={content} />;
    case 'after-sales':
      return <AfterSalesPage content={content} />;
    case 'owners-manual':
      return <OwnersManualPage content={content} />;
    case 'about':
      return <AboutPage content={content} />;
    case 'test-ride':
      return <TestRidePage prefillSlug={route.prefillSlug} content={content} />;
    case 'contact':
      return <ContactPage content={content} />;
    default:
      return <HomePage content={content} />;
  }
}

export function WebsiteApp() {
  const { route, navigate, switchToDashboard } = useApp();
  const [content, setContent] = useState<SiteContentMap | null>(null);
  const [contentError, setContentError] = useState<string | null>(null);
  const [contentLoading, setContentLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState<MenuVariant | null>(null);

  const loadContent = useCallback(async () => {
    setContentLoading(true);
    setContentError(null);
    try {
      const res = await apiGet<{ content: SiteContentMap }>('/api/public/site-content');
      setContent(res.content ?? {});
    } catch (err) {
      setContentError(err instanceof Error ? err.message : 'Failed to load site content.');
    } finally {
      setContentLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadContent();
  }, [loadContent]);

  // Default titles + scroll restoration per page (detail pages override the
  // title themselves once their own data has loaded).
  useEffect(() => {
    document.title = DEFAULT_TITLES[route.page] ?? 'CFMoto Pokhara';
    window.scrollTo({ top: 0 });
  }, [route.page]);

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(null);
  }, [route]);

  const go = useCallback(
    (r: WebsiteRoute) => {
      setMobileOpen(false);
      navigate(r);
    },
    [navigate],
  );

  function isNavActive(page: WebsiteRoute['page']): boolean {
    if (route.page === page) return true;
    return page === 'motorcycles' && route.page === 'motorcycle-detail';
  }

  // Models / Accessories / Spare Parts open the dark selector panel instead
  // of navigating; every other nav item navigates directly.
  const handleNavClick = useCallback(
    (page: WebsiteRoute['page']) => {
      setMobileOpen(false);
      const variant = menuVariantFor(page);
      if (variant) {
        setMenuOpen((cur) => (cur === variant ? null : variant));
        return;
      }
      setMenuOpen(null);
      navigate({ page });
    },
    [navigate],
  );

  return (
    <div className="flex min-h-screen flex-col bg-white text-ink">
      {content && content.announcement_active === 'true' && content.announcement_text ? (
        <p className="bg-accent-brand px-4 py-2 text-center text-sm font-medium text-white">
          {content.announcement_text}
        </p>
      ) : null}

      <header className="sticky top-0 z-40 border-b border-white/10 bg-ink/95 backdrop-blur">
        <div className="relative mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 md:px-6">
          <LogoMark onHome={() => go({ page: 'home' })} />

          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
            {NAV_ITEMS.map((item) => {
              const variant = menuVariantFor(item.page);
              const active = isNavActive(item.page) || (variant !== null && menuOpen === variant);
              return (
                <button
                  key={item.page}
                  type="button"
                  onClick={() => handleNavClick(item.page)}
                  aria-current={isNavActive(item.page) && !variant ? 'page' : undefined}
                  aria-expanded={variant ? menuOpen === variant : undefined}
                  aria-haspopup={variant ? 'dialog' : undefined}
                  className={cn(
                    'rounded-md px-3 py-2 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent-brand',
                    active
                      ? 'bg-white/10 text-white'
                      : 'text-white/80 hover:bg-white/5 hover:text-white',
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
              className="hidden min-h-11 rounded-md bg-accent-brand px-4 text-white hover:bg-accent-deep md:inline-flex"
            >
              Book Test Ride
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={switchToDashboard}
              title="Staff dashboard"
              aria-label="Staff dashboard"
              className="text-white/80 hover:bg-white/10 hover:text-white"
            >
              <UserCog className="h-5 w-5" aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileOpen((open) => !open)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              className="text-white hover:bg-white/10 hover:text-white md:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
            </Button>
          </div>

          {mobileOpen ? (
            <div className="absolute inset-x-0 top-full rounded-b-lg border border-t-0 border-white/10 bg-ink p-4 shadow-2xl md:hidden">
              <nav className="space-y-1" aria-label="Mobile navigation">
                {NAV_ITEMS.map((item) => (
                  <button
                    key={item.page}
                    type="button"
                    onClick={() => handleNavClick(item.page)}
                    aria-current={isNavActive(item.page) && item.page !== 'motorcycles' ? 'page' : undefined}
                    className={cn(
                      'block w-full rounded-md px-3 py-2.5 text-left text-sm transition-colors',
                      isNavActive(item.page)
                        ? 'bg-white/10 text-white'
                        : 'text-white/80 hover:bg-white/5 hover:text-white',
                    )}
                  >
                    {item.label}
                  </button>
                ))}
                <div className="pt-2">
                  <Button
                    onClick={() => go({ page: 'test-ride' })}
                    className="min-h-11 w-full bg-accent-brand text-white hover:bg-accent-deep"
                  >
                    Book Test Ride
                  </Button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    switchToDashboard();
                  }}
                  className="mt-1 flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-left text-sm text-white/70 transition-colors hover:bg-white/5 hover:text-white"
                >
                  <UserCog className="h-4 w-4" aria-hidden /> Staff Portal
                </button>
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
        {contentLoading ? (
          <WebsiteLoadingState />
        ) : contentError ? (
          <LoadErrorPanel message={contentError} onRetry={() => void loadContent()} />
        ) : content ? (
          renderPage(route, content)
        ) : null}
      </main>

      {content && !contentError ? (
        <SiteFooter content={content} onNavigate={go} onStaff={switchToDashboard} />
      ) : null}
    </div>
  );
}

export default WebsiteApp;
