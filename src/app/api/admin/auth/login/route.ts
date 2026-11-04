// Staff login: rate-limited, scrypt-verified, DB-backed session cookie.

import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { SESSION_COOKIE, createSession, verifyPassword } from '@/lib/auth';
import { clientIp, json, jsonError, rateLimit, readJson } from '@/lib/api-utils';
import { logAudit } from '@/lib/audit';

const bodySchema = z.object({
  email: z.string().min(1),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    if (!rateLimit(`login:${clientIp(req)}`, 10, 60_000)) {
      return jsonError('Too many attempts — please try again shortly', 429);
    }

    const body = await readJson(req);
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? 'Email and password are required', 400);
    }

    const email = parsed.data.email.trim().toLowerCase();
    const staff = await db.staff.findUnique({ where: { email } });
    if (!staff || !verifyPassword(parsed.data.password, staff.passwordHash)) {
      return jsonError('Invalid email or password', 401);
    }
    if (!staff.active) {
      return jsonError('This account has been deactivated', 403);
    }

    const { token } = await createSession(staff.id);
    await logAudit({
      staffName: staff.name,
      staffRole: staff.role,
      action: 'LOGIN',
      entityType: 'Auth',
      entityId: staff.id,
      entityLabel: staff.email,
    });

    const res = json({
      staff: { id: staff.id, name: staff.name, email: staff.email, role: staff.role },
    });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 7 * 24 * 3600,
    });
    return res;
  } catch (error) {
    console.error('POST /api/admin/auth/login failed:', error);
    return jsonError('Internal server error', 500);
  }
}
