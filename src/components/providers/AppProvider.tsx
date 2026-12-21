'use client';

// Top-level public website context. The public website is a pure
// presentation layer — all staff management (authentication, RBAC, content
// editing) lives in the dedicated Himalayan Auto staff management
// application, which talks to the same Spring Boot backend. This context
// only tracks the client-side website route.

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useEffect,
  type ReactNode,
} from 'react';
import type { WebsiteRoute } from '@/lib/types';
import { routeFromBrowserLocation, routeHref } from '@/lib/website-routes';

interface AppContextValue {
  route: WebsiteRoute;
  navigate: (route: WebsiteRoute) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  children,
  initialRoute = { page: 'home' },
}: {
  children: ReactNode;
  initialRoute?: WebsiteRoute;
}) {
  const [route, setRoute] = useState<WebsiteRoute>(initialRoute);

  const navigate = useCallback((r: WebsiteRoute) => {
    const href = routeHref(r);
    if (`${window.location.pathname}${window.location.search}` !== href) {
      window.history.pushState(null, '', href);
    }
    setRoute(r);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const handlePopState = () => setRoute(routeFromBrowserLocation());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({ route, navigate }),
    [route, navigate],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
