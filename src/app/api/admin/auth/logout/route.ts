// Logout: destroy the DB session (when present) and expire the cookie.

import type { NextRequest } from 'next/server';
import { SESSION_COOKIE, destroySession } from '@/lib/auth';
import { json } from '@/lib/api-utils';

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    if (token) {
      await destroySession(token);
    }

    const res = json({ ok: true });
    res.cookies.set(SESSION_COOKIE, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 0,
    });
    return res;
  } catch (error) {
    console.error('POST /api/admin/auth/logout failed:', error);
    return json({ ok: true });
  }
}
