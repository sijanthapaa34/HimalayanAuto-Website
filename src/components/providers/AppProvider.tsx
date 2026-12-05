'use client';

// Top-level app context: switches between the public website surface and the
// internal staff dashboard surface (single integrated platform, two views),
// tracks staff auth state against the Spring Boot backend (JWT with refresh),
// and exposes client-side website routing.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { authService } from '@/lib/backend/services';
import { clearTokens, getAccessToken, getRefreshToken, storeTokens } from '@/lib/backend/client';
import type { UserResponse } from '@/lib/backend/types';
import type { WebsiteRoute } from '@/lib/types';

export type Surface = 'website' | 'dashboard';
export type DashboardTab =
  | 'overview'
  | 'motorcycles'
  | 'inventory'
  | 'purchasing'
  | 'sales'
  | 'customers'
  | 'service'
  | 'crm'
  | 'team'
  | 'reports';

interface AppContextValue {
  surface: Surface;
  setSurface: (s: Surface) => void;
  switchToDashboard: () => void;
  switchToWebsite: () => void;
  route: WebsiteRoute;
  navigate: (route: WebsiteRoute) => void;
  /** Authenticated staff user from the Spring backend (JWT). */
  user: UserResponse | null;
  authLoading: boolean;
  refreshAuth: () => Promise<void>;
  login: (email: string, password: string) => Promise<UserResponse>;
  logout: () => Promise<void>;
  dashboardTab: DashboardTab;
  setDashboardTab: (t: DashboardTab) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [surface, setSurfaceState] = useState<Surface>('website');
  const [route, setRoute] = useState<WebsiteRoute>({ page: 'home' });
  const [user, setUser] = useState<UserResponse | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>('overview');

  const refreshAuth = useCallback(async () => {
    try {
      if (!getAccessToken() && !getRefreshToken()) {
        setUser(null);
        return;
      }
      const me = await authService.me();
      setUser(me);
    } catch {
      // Access token expired and refresh failed — force a clean sign-in state.
      setUser(null);
      clearTokens();
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // `?staff` (bare) or `?staff=1` both open the dashboard surface.
    if (params.has('staff')) {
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

  const login = useCallback(async (email: string, password: string) => {
    const res = await authService.login({ email: email.trim().toLowerCase(), password });
    storeTokens(res.accessToken, res.refreshToken);
    setUser(res.user);
    // A different account may not see the tab the previous user was on.
    setDashboardTab('overview');
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      // Revoke server-side (all sessions) while the access token still works.
      const token = getAccessToken();
      if (token) {
        await fetch('/bapi/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => undefined);
      }
    } finally {
      clearTokens();
      setUser(null);
      setDashboardTab('overview');
    }
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      surface,
      setSurface,
      switchToDashboard: () => setSurface('dashboard'),
      switchToWebsite: () => setSurface('website'),
      route,
      navigate,
      user,
      authLoading,
      refreshAuth,
      login,
      logout,
      dashboardTab,
      setDashboardTab,
    }),
    [surface, setSurface, route, navigate, user, authLoading, refreshAuth, login, logout, dashboardTab],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
