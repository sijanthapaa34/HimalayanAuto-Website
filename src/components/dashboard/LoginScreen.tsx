'use client';

// Staff sign-in against the Spring Boot backend (JWT). Error mapping follows
// the backend contract: 401 INVALID_CREDENTIALS (anti-enumeration message),
// 429 RATE_LIMITED (per-IP+email limiter), 400 WEAK_PASSWORD etc.

import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, LockKeyhole } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { BrandMark } from '@/components/brand/BrandMark';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiError } from '@/lib/backend/client';

const SELLING_POINTS = [
  'Live inventory synced from the showroom floor',
  'Sales, workshop and stock in one system',
  'JWT-secured sessions with role-based access',
];

/**
 * Real accounts seeded in this demo environment (created through the backend
 * /api/users API — not mock data). Click to fill the form.
 */
const SEEDED_ACCOUNTS = [
  { label: 'Showroom admin', role: 'ADMIN', email: 'admin@himalayanauto.com.np', password: 'NexusOwner#2025' },
  { label: 'Sales desk', role: 'SALES', email: 'sales@himalayanauto.com.np', password: 'Lakeside#Bike26' },
  { label: 'Service advisor', role: 'SERVICE', email: 'service@himalayanauto.com.np', password: 'Workshop#Rana26' },
];

export function LoginScreen() {
  const { login } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Same-origin (?staff) entries keep the surface on the dashboard after login.
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).get('staff')) {
      window.sessionStorage.setItem('cfm_surface', 'dashboard');
    }
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email, password);
      window.sessionStorage.setItem('cfm_surface', 'dashboard');
      // Clean the ?staff param so a shareable URL lands on the public site.
      window.history.replaceState(null, '', '/');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'INVALID_CREDENTIALS' || err.status === 401) {
          setError('Invalid email or password.');
        } else if (err.code === 'RATE_LIMITED' || err.status === 429) {
          setError(err.message);
        } else if (err.code === 'NOT_ACTIVE') {
          setError('This account has been deactivated. Contact the showroom admin.');
        } else {
          setError(err.message);
        }
      } else {
        setError('Sign in failed — please try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#1a1b1c] px-4 py-10">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-xl border border-white/10 bg-[#1a1b1c] shadow-2xl md:grid-cols-2">
        {/* Brand panel */}
        <div className="relative hidden flex-col justify-between bg-gradient-to-b from-[#334650] to-[#1a1b1c] p-8 text-white md:flex">
          <div>
            <BrandMark />
            <h1 className="mt-8 font-serif text-2xl font-semibold leading-snug">
              One platform. Every motorcycle, part and inquiry.
            </h1>
            <ul className="mt-6 space-y-3 text-sm text-white/70">
              {SELLING_POINTS.map((p) => (
                <li key={p} className="flex gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#3681a6]" aria-hidden />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-white/40">Internal system — authorized staff only</p>
        </div>

        {/* Form panel */}
        <div className="bg-white p-8 sm:p-10">
          <div className="md:hidden">
            <BrandMark size="sm" />
          </div>
          <h2 className="mt-4 font-serif text-xl font-semibold text-[#1a1b1c] md:mt-0">Staff sign in</h2>
          <p className="mt-1 text-sm text-[#6f7578]">Use your showroom staff account.</p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="login-email">Email</Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                placeholder="you@himalayanauto.com.np"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="login-password">Password</Label>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                minLength={10}
                placeholder="••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-md border border-[#92453e]/30 bg-[#92453e]/10 px-3 py-2 text-sm text-[#7a3932]">
                {error}
              </p>
            )}

            <Button
              type="submit"
              disabled={busy}
              className="h-11 w-full bg-[#3681a6] text-white hover:bg-[#2b6a8a]"
            >
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <LockKeyhole className="mr-2 h-4 w-4" aria-hidden />}
              {busy ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>

          <div className="mt-8 rounded-lg border border-[#b8c8cf] bg-[#eff0f1] p-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-[#6f7578]">
              Demo accounts — click to fill
            </p>
            <div className="mt-2 grid gap-1.5">
              {SEEDED_ACCOUNTS.map((a) => (
                <button
                  key={a.email}
                  type="button"
                  onClick={() => {
                    setEmail(a.email);
                    setPassword(a.password);
                  }}
                  className="flex items-center justify-between gap-2 rounded-md border border-[#b8c8cf] bg-white px-3 py-2 text-left text-xs transition-colors hover:border-[#3681a6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3681a6]"
                >
                  <span className="font-medium text-[#1a1b1c]">{a.label}</span>
                  <span className="font-mono text-[11px] text-[#6f7578]">{a.email}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LoginScreen;
