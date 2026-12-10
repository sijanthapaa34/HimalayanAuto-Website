/**
 * Server-side (React Server Component) data helpers for crawler-visible
 * rendering — PUBLIC WEBSITE surface only.
 *
 * Fetches hit the Spring backend directly via BACKEND_ORIGIN (the same
 * convention the /bapi proxy route uses), because the same-origin /bapi
 * path is a browser-facing route. Every helper fails open: on any error it
 * returns null so the page still renders and structured data is simply
 * omitted instead of becoming stale or fabricated.
 */

import type { PublicWebsiteHome } from './types';

/** Load the homepage bundle (settings, banners, featured motorcycles/products). */
export async function fetchHomeBundle(): Promise<PublicWebsiteHome | null> {
  const origin = (process.env.BACKEND_ORIGIN ?? 'http://127.0.0.1:8080').replace(/\/+$/, '');
  try {
    const res = await fetch(`${origin}/api/public/website/home`, { cache: 'no-store' });
    if (!res.ok) return null;
    const body: unknown = await res.json();
    if (
      body &&
      typeof body === 'object' &&
      (body as { success?: unknown }).success === true &&
      'data' in (body as Record<string, unknown>)
    ) {
      return ((body as { data?: PublicWebsiteHome }).data) ?? null;
    }
    return null;
  } catch {
    return null;
  }
}
