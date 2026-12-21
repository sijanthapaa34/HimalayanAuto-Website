/**
 * Server-side (React Server Component) data helpers for crawler-visible
 * rendering — PUBLIC WEBSITE surface only.
 *
 * Fetches hit the same configured Spring API origin as browser requests.
 * The shared HTTP client handles response envelopes and errors; a missing
 * bundle only omits crawler-visible structured data.
 */

import { websiteService } from './services';
import type { PublicWebsiteHome } from './types';

export const SERVER_API_HEADERS = {
  Origin:
    process.env.API_REQUEST_ORIGIN?.trim() ||
    (process.env.NODE_ENV === 'production'
      ? 'https://himalayanauto.com'
      : 'http://localhost:3001'),
};

/** Load the homepage bundle (settings, banners, featured motorcycles/products). */
export async function fetchHomeBundle(): Promise<PublicWebsiteHome | null> {
  try {
    return await websiteService.home(SERVER_API_HEADERS);
  } catch (error) {
    console.error('Unable to load public homepage content on the server.', error);
    return null;
  }
}
