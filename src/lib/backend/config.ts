const defaultApiBaseUrl =
  process.env.NODE_ENV === 'production'
    ? 'https://api.himalayanauto.com'
    : 'http://localhost:8080';

/** Public Spring API origin. Set NEXT_PUBLIC_API_BASE_URL at build time to override. */
export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL?.trim() || defaultApiBaseUrl
).replace(/\/+$/, '');
