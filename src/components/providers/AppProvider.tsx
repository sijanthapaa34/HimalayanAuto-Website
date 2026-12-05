'use client';

// Top-level app context: switches between the public website surface and the
// internal staff dashboard surface (single integrated platform, two views),
// tracks staff auth state, and exposes client-side website routing.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { apiGet, apiSend } from '@/lib/client-api';
import type { PublicStaff, WebsiteRoute } from '@/lib/types';

export type Surface = 'website' | 'dashboard';
export type DashboardTab =
  | 'overview'
  | 'motorcycles'
  | 'products'
  | 'inquiries'
  | 'content'
  | 'emails'
  | 'audit'
  | 'team';

interface AppContextValue {
  surface: Surface;
  setSurface: (s: Surface) => void;
  switchToDashboard: () => void;
  switchToWebsite: () => void;
  route: WebsiteRoute;
  navigate: (route: WebsiteRoute) => void;
  staff: PublicStaff | null;
  authLoading: boolean;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
  dashboardTab: DashboardTab;
  setDashboardTab: (t: DashboardTab) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [surface, setSurfaceState] = useState<Surface>('website');
  const [route, setRoute] = useState<WebsiteRoute>({ page: 'home' });
  const [staff, setStaff] = useState<PublicStaff | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>('overview');

  const refreshAuth = useCallback(async () => {
    try {
      const res = await apiGet<{ staff: PublicStaff | null }>('/api/admin/auth/me');
      setStaff(res.staff ?? null);
    } catch {
      setStaff(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    // The public site no longer shows any sign-in entry points; staff reach
    // their portal via the direct /?staff URL (or a saved surface choice).
    const params = new URLSearchParams(window.location.search);
    if (params.get('staff')) {
      setSurfaceState('dashboard');
      window.sessionStorage.setItem('cfm_surface', 'dashboard');
    } else {
      const saved = window.sessionStorage.getItem('cfm_surface');
      if (saved === 'dashboard' || saved === 'website') setSurfaceState(saved);
    }
    void refreshAuth();
  }, [refreshAuth]);

  const setSurface = useCallback((s: Surface) => {
    setSurfaceState(s);
    window.sessionStorage.setItem('cfm_surface', s);
    window.scrollTo({ top: 0 });
  }, []);

  const navigate = useCallback(
    (r: WebsiteRoute) => {
      setRoute(r);
      setSurface('website');
    },
    [setSurface],
  );

  const logout = useCallback(async () => {
    try {
      await apiSend('/api/admin/auth/logout', 'POST');
    } catch {
      // ignore
    }
    setStaff(null);
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      surface,
      setSurface,
      switchToDashboard: () => setSurface('dashboard'),
      switchToWebsite: () => setSurface('website'),
      route,
      navigate,
      staff,
      authLoading,
      refreshAuth,
      logout,
      dashboardTab,
      setDashboardTab,
    }),
    [surface, setSurface, route, navigate, staff, authLoading, refreshAuth, logout, dashboardTab],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
