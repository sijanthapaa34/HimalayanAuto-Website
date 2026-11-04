// Staff authentication: scrypt password hashing + DB-backed sessions
// delivered via an httpOnly cookie. (NextAuth-grade patterns, dependency-light.)

import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { db } from '@/lib/db';

export const SESSION_COOKIE = 'cfm_session';
const SESSION_TTL_MS = 7 * 24 * 3600 * 1000; // 7 days

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(candidate, expected);
}

export async function createSession(staffId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.staffSession.create({ data: { token, staffId, expiresAt } });
  return { token, expiresAt };
}

export async function destroySession(token: string): Promise<void> {
  await db.staffSession.deleteMany({ where: { token } });
}

export interface SessionStaff {
  id: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
}

/** Resolve the logged-in staff from a route handler request (or server side). */
export async function getSessionStaff(req?: NextRequest): Promise<SessionStaff | null> {
  let token: string | undefined;
  if (req) {
    token = req.cookies.get(SESSION_COOKIE)?.value;
  } else {
    const jar = await cookies();
    token = jar.get(SESSION_COOKIE)?.value;
  }
  if (!token) return null;
  const session = await db.staffSession.findUnique({
    where: { token },
    include: { staff: true },
  });
  if (!session) return null;
  if (session.expiresAt.getTime() < Date.now()) {
    await db.staffSession.deleteMany({ where: { token } }).catch(() => undefined);
    return null;
  }
  if (!session.staff.active) return null;
  return {
    id: session.staff.id,
    name: session.staff.name,
    email: session.staff.email,
    role: session.staff.role,
    active: session.staff.active,
  };
}
