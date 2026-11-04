// Shared API route helpers: JSON envelopes, RBAC-gated auth, and a simple
// in-memory rate limiter for public submission endpoints.

import { NextRequest, NextResponse } from 'next/server';
import { getSessionStaff, type SessionStaff } from '@/lib/auth';
import { can, type Permission } from '@/lib/rbac';

export function json(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function jsonError(message: string, status = 400): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

export type AuthResult =
  | { ok: true; staff: SessionStaff }
  | { ok: false; response: NextResponse };

/** Require a logged-in, active staff member; optionally with a permission. */
export async function requireStaff(req: NextRequest, perm?: Permission): Promise<AuthResult> {
  const staff = await getSessionStaff(req);
  if (!staff) return { ok: false, response: jsonError('Authentication required', 401) };
  if (perm && !can(staff.role, perm)) {
    return { ok: false, response: jsonError('You do not have permission to perform this action', 403) };
  }
  return { ok: true, staff };
}

// ─── Rate limiting (per IP, sliding window) ───────────────────────────

const buckets = new Map<string, number[]>();

export function clientIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'local'
  );
}

/** Simple sliding-window limiter. Returns true when allowed. */
export function rateLimit(key: string, limit = 5, windowMs = 60_000): boolean {
  const now = Date.now();
  const arr = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) {
    buckets.set(key, arr);
    return false;
  }
  arr.push(now);
  buckets.set(key, arr);
  return true;
}

/** Safe JSON body parse. */
export async function readJson<T = Record<string, unknown>>(req: NextRequest): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

export function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

export function num(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return undefined;
}

export function bool(v: unknown): boolean | undefined {
  if (typeof v === 'boolean') return v;
  if (v === 'true') return true;
  if (v === 'false') return false;
  return undefined;
}
