/**
 * Centralized HTTP client for the HimalayanAuto Spring Boot backend.
 *
 * - All backend requests go through the same-origin `/bapi` proxy
 *   (Next.js rewrite → Spring Boot on :8080), so the backend's CORS
 *   allowlist never rejects arbitrary preview origins.
 * - JWT access/refresh tokens live in localStorage; a single-flight refresh
 *   retries a failed call once when the access token expires (15 min TTL).
 * - Normalizes the backend's three error shapes into one `ApiError`:
 *     1. ApiResponse envelope  { success:false, error:{ status, code, message, field } }
 *     2. Security filter 401   { code:"UNAUTHORIZED", message:"Authentication required" }
 *     3. Boot default /error   { status, error, path }
 */

import type { ApiEnvelope, AnyPage, PagedResponse, SpringPage } from './types';

const BACKEND_BASE = '/bapi';
const ACCESS_KEY = 'ha_access_token';
const REFRESH_KEY = 'ha_refresh_token';

/** True when a refresh request is already in flight (single-flight lock). */
let refreshPromise: Promise<boolean> | null = null;

export class ApiError extends Error {
  status: number;
  code: string;
  field?: string;
  constructor(status: number, code: string, message: string, field?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.field = field;
  }
}

// ─── Token storage ────────────────────────────────────────────────────────
export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(REFRESH_KEY);
}

export function storeTokens(access: string, refresh: string): void {
  window.localStorage.setItem(ACCESS_KEY, access);
  window.localStorage.setItem(REFRESH_KEY, refresh);
}

export function clearTokens(): void {
  window.localStorage.removeItem(ACCESS_KEY);
  window.localStorage.removeItem(REFRESH_KEY);
}

// ─── URL & image helpers ──────────────────────────────────────────────────
function backendUrl(path: string, query?: Record<string, string | number | boolean | undefined | null>): string {
  const qs = new URLSearchParams();
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    }
  }
  const q = qs.toString();
  return `${BACKEND_BASE}${path}${q ? `?${q}` : ''}`;
}

/** Resolve an image path returned by the backend into a renderable URL. */
export function assetUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith('/uploads/')) return `${BACKEND_BASE}${path}`;
  return path;
}

// ─── Error normalization ──────────────────────────────────────────────────
function normalizeError(status: number, body: unknown): ApiError {
  if (body && typeof body === 'object') {
    const b = body as Record<string, unknown>;
    // Shape 1: ApiResponse envelope
    if (b.success === false && b.error && typeof b.error === 'object') {
      const err = b.error as { status?: number; code?: string; message?: string; field?: string };
      return new ApiError(err.status ?? status, err.code ?? 'ERROR', err.message ?? 'Request failed', err.field);
    }
    // Shape 2: security filter flat 401
    if (typeof b.code === 'string' && typeof b.message === 'string' && b.success === undefined) {
      return new ApiError(status, b.code, b.message);
    }
    // Shape 3: Boot default /error JSON
    if (typeof b.status === 'number' && (typeof b.error === 'string' || b.message)) {
      return new ApiError(status, 'HTTP_ERROR', (b.message as string) ?? (b.error as string) ?? 'Request failed');
    }
  }
  return new ApiError(status, 'HTTP_ERROR', `Request failed (${status})`);
}

// ─── Core request ─────────────────────────────────────────────────────────
async function requestOnce<T>(method: string, path: string, query: Record<string, string | number | boolean | undefined | null> | undefined, body: unknown, auth: boolean, isRetry: boolean): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = getAccessToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }
  let res: Response;
  try {
    res = await fetch(backendUrl(path, query), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the showroom server — check your connection.');
  }

  if (res.status === 204) return null as T;

  let payload: unknown = null;
  const text = await res.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (res.status === 401 && auth && !isRetry) {
    const refreshed = await refreshTokens();
    if (refreshed) {
      return requestOnce<T>(method, path, query, body, auth, true);
    }
    throw normalizeError(res.status, payload) ?? new ApiError(401, 'UNAUTHENTICATED', 'Authentication required');
  }

  if (!res.ok) throw normalizeError(res.status, payload);

  // Success: unwrap the ApiResponse envelope when present, else return raw JSON.
  const env = payload as ApiEnvelope<T> | null;
  if (env && typeof env === 'object' && env.success === true && 'data' in env) {
    return env.data as T;
  }
  if (env && typeof env === 'object' && env.success === false) {
    throw normalizeError(res.status, payload);
  }
  return payload as T;
}

export async function apiRequest<T>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  opts?: {
    query?: Record<string, string | number | boolean | undefined | null>;
    body?: unknown;
    auth?: boolean;
  },
): Promise<T> {
  return requestOnce<T>(method, path, opts?.query, opts?.body, opts?.auth ?? true, false);
}

export const backendGet = <T>(path: string, query?: Record<string, string | number | boolean | undefined | null>) =>
  apiRequest<T>('GET', path, { query });

export const backendPost = <T>(path: string, body?: unknown, query?: Record<string, string | number | boolean | undefined | null>) =>
  apiRequest<T>('POST', path, { body, query });

export const backendPut = <T>(path: string, body?: unknown) => apiRequest<T>('PUT', path, { body });

export const backendPatch = <T>(path: string, body?: unknown, query?: Record<string, string | number | boolean | undefined | null>) =>
  apiRequest<T>('PATCH', path, { body, query });

export const backendDelete = <T>(path: string, query?: Record<string, string | number | boolean | undefined | null>) =>
  apiRequest<T>('DELETE', path, { query });

// ─── Refresh flow ─────────────────────────────────────────────────────────
export async function refreshTokens(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const rt = getRefreshToken();
    if (!rt) return false;
    try {
      const res = await fetch(backendUrl('/api/auth/refresh'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: rt }),
        cache: 'no-store',
      });
      if (!res.ok) {
        clearTokens();
        return false;
      }
      const payload = (await res.json()) as ApiEnvelope<{ accessToken: string; refreshToken: string; user: unknown }>;
      const data = payload?.data;
      if (payload?.success && data?.accessToken && data?.refreshToken) {
        storeTokens(data.accessToken, data.refreshToken);
        return true;
      }
      clearTokens();
      return false;
    } catch {
      return false;
    } finally {
      window.setTimeout(() => {
        refreshPromise = null;
      }, 50);
    }
  })();
  return refreshPromise;
}

// ─── Multipart upload ─────────────────────────────────────────────────────
export async function backendUploadFiles(files: File[]): Promise<string[]> {
  const token = getAccessToken();
  const form = new FormData();
  for (const f of files) form.append('file', f);
  let res: Response;
  try {
    res = await fetch(backendUrl('/api/uploads'), {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the showroom server — check your connection.');
  }
  const text = await res.text();
  let payload: unknown = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }
  if (res.status === 401) {
    const refreshed = await refreshTokens();
    if (refreshed) return backendUploadFiles(files);
  }
  if (!res.ok) throw normalizeError(res.status, payload);
  const env = payload as ApiEnvelope<{ urls: string[] }> | null;
  if (env?.success && env.data?.urls) return env.data.urls;
  throw normalizeError(res.status, payload);
}

// ─── Page normalization ───────────────────────────────────────────────────
export interface NormalizedPage<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

const EMPTY_PAGE: NormalizedPage<never> = { content: [], page: 0, size: 0, totalElements: 0, totalPages: 0, last: true };

export function normalizePage<T>(page: AnyPage<T> | null | undefined): NormalizedPage<T> {
  if (!page || typeof page !== 'object' || !Array.isArray((page as { content?: unknown }).content)) {
    return EMPTY_PAGE as NormalizedPage<T>;
  }
  const p = page as PagedResponse<T> & Partial<SpringPage<T>>;
  return {
    content: p.content,
    page: typeof p.page === 'number' ? p.page : (typeof p.number === 'number' ? p.number : 0),
    size: typeof p.size === 'number' ? p.size : 0,
    totalElements: typeof p.totalElements === 'number' ? p.totalElements : p.content.length,
    totalPages: typeof p.totalPages === 'number' ? p.totalPages : 1,
    last: Boolean(p.last),
  };
}
