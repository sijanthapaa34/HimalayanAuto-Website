'use client';

// Full-screen staff sign-in surface with demo account quick-fill.
// Authenticates against the Spring Boot backend (JWT with refresh tokens).
// On success the AppProvider auth state mounts the dashboard shell.

import { useState, type FormEvent } from 'react';
import { Check, Globe } from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '@/components/providers/AppProvider';
import { ApiError } from '@/lib/backend/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, InlineSpinner } from './shared';

interface DemoAccount {
  role: string;
  email: string;
  password: string;
}

/** Real accounts seeded in this environment (created via the backend /api/users API). */
const DEMO_ACCOUNTS: DemoAccount[] = [
  { role: 'Owner', email: 'admin@himalayanauto.com.np', password: 'NexusOwner#2025' },
  { role: 'Sales', email: 'sales@himalayanauto.com.np', password: 'Lakeside#Bike26' },
  { role: 'Service', email: 'service@himalayanauto.com.np', password: 'Workshop#Rana26' },
];

const SELLING_POINTS = [
  'Live inventory synced from the showroom floor',
  'Sales, workshop and stock in one system',
  'Every action audited',
];

export function LoginScreen() {
  const { login, switchToWebsite } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(email, password);
      toast.success(`Welcome back, ${user.fullName}`);
      window.sessionStorage.setItem('cfm_surface', 'dashboard');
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
        setError('Invalid email or password');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-ink p-4">
      <div className="grid w-full max-w-3xl overflow-hidden rounded-lg bg-white shadow-2xl md:grid-cols-2">
        {/* Brand panel (desktop only) */}
        <div className="relative hidden bg-steel p-8 text-white md:block">
          <p className="font-mono text-sm tracking-widest">
            CFMOTO <span className="text-accent-brand">POKHARA</span>
          </p>
          <h1 className="mt-10 font-serif text-2xl font-semibold leading-snug">
            One platform. Every motorcycle, part and inquiry.
          </h1>
          <ul className="mt-8 space-y-3">
            {SELLING_POINTS.map((point) => (
              <li key={point} className="flex items-center gap-2.5 text-sm text-white/80">
                <Check className="h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                {point}
              </li>
            ))}
          </ul>
          <p className="absolute bottom-8 left-8 text-xs text-white/50">
            Internal system — authorized staff only
          </p>
        </div>

        {/* Sign-in panel */}
        <div className="p-8">
          <h2 className="font-serif text-xl font-semibold text-ink">Staff sign in</h2>
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <Field label="Email">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="you@himalayanauto.com.np"
                required
              />
            </Field>
            <Field label="Password">
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="••••••••"
                required
                minLength={10}
              />
            </Field>
            {error && (
              <p role="alert" className="text-sm text-bad">
                {error}
              </p>
            )}
            <Button
              type="submit"
              disabled={submitting}
              className="w-full bg-accent-brand text-white hover:bg-accent-deep"
            >
              {submitting && <InlineSpinner />}
              {submitting ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>

          <div className="mt-6 rounded-md border border-line bg-mist p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-[#6f7578]">
              Demo accounts — click to fill
            </p>
            <div className="mt-2 space-y-0.5">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => {
                    setEmail(account.email);
                    setPassword(account.password);
                    setError(null);
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded px-2 py-1.5 text-left text-xs transition-colors hover:bg-cloud"
                >
                  <span className="font-medium text-ink">{account.role}</span>
                  <span className="font-mono text-[#6f7578]">{account.email}</span>
                </button>
              ))}
            </div>
          </div>

          <Button variant="ghost" size="sm" className="mt-4" onClick={switchToWebsite}>
            <Globe aria-hidden />
            View public website
          </Button>
        </div>
      </div>
    </div>
  );
}

export default LoginScreen;
