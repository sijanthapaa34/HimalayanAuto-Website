/**
 * Centralized HTTP client for the HimalayanAuto Spring Boot backend —
 * PUBLIC WEBSITE EDITION (no staff auth in this surface).
 *
 * - Browser and server requests use one configurable Spring API origin.
 * - Normalizes the backend's error shapes into one `ApiError`:
 *     1. ApiResponse envelope  { success:false, error:{ status, code, message, field } }
 *     2. Security filter 401   { code:"UNAUTHORIZED", message:"Authentication required" }
 *     3. Boot default /error   { status, error, path }
 */

import type { ApiEnvelope } from './types';
import { API_BASE_URL } from './config';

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

// ─── URL & image helpers ──────────────────────────────────────────────────
function backendUrl(path: string, query?: Record<string, string | number | boolean | undefined | null>): string {
  const qs = new URLSearchParams();
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    }
  }
  const q = qs.toString();
  return `${API_BASE_URL}${path}${q ? `?${q}` : ''}`;
}

/** Resolve an image path returned by the backend into a renderable URL. */
export function assetUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith('/uploads/')) return `${API_BASE_URL}${path}`;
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

// ─── Core request (public endpoints are always unauthenticated) ───────────
async function requestOnce<T>(
  method: string,
  path: string,
  query: Record<string, string | number | boolean | undefined | null> | undefined,
  body: unknown,
  requestHeaders?: Record<string, string>,
): Promise<T> {
  const headers: Record<string, string> = { ...requestHeaders };
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !isFormData) headers['Content-Type'] = 'application/json';
  let requestBody: BodyInit | undefined;
  if (body !== undefined) {
    requestBody = isFormData && typeof FormData !== 'undefined' && body instanceof FormData
      ? body
      : JSON.stringify(body);
  }
  let res: Response;
  try {
    res = await fetch(backendUrl(path, query), {
      method,
      headers,
      body: requestBody,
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
      if (res.ok) {
        throw new ApiError(res.status, 'INVALID_RESPONSE', 'The backend returned an invalid response.');
      }
    }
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
    headers?: Record<string, string>;
  },
): Promise<T> {
  return requestOnce<T>(method, path, opts?.query, opts?.body, opts?.headers);
}

export const backendGet = <T>(
  path: string,
  query?: Record<string, string | number | boolean | undefined | null>,
  headers?: Record<string, string>,
) => apiRequest<T>('GET', path, { query, headers });

export const backendPost = <T>(
  path: string,
  body?: unknown,
  query?: Record<string, string | number | boolean | undefined | null>,
  headers?: Record<string, string>,
) => apiRequest<T>('POST', path, { body, query, headers });
