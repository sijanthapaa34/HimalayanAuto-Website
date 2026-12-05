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
  type ReactNode,
} from 'react';
import type { WebsiteRoute } from '@/lib/types';

interface AppContextValue {
  route: WebsiteRoute;
  navigate: (route: WebsiteRoute) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<WebsiteRoute>({ page: 'home' });

  const navigate = useCallback((r: WebsiteRoute) => {
    setRoute(r);
    window.scrollTo({ top: 0 });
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
