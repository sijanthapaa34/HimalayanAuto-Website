// Public test-ride booking. Creates a TEST_RIDE inquiry referencing a
// PUBLISHED motorcycle, plus an email outbox entry for the showroom.

import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { clientIp, json, jsonError, rateLimit, readJson } from '@/lib/api-utils';
import { isValidNepalPhone, todayIso } from '@/lib/format';

export const dynamic = 'force-dynamic';

const FALLBACK_SHOWROOM_EMAIL = 'sales@cfmotopokhara.com.np';

const bodySchema = z.object({
  name: z.string().trim().min(2, 'Please enter your full name').max(100),
  phone: z
    .string()
    .trim()
    .min(1, 'Phone number is required')
    .refine((v) => isValidNepalPhone(v), { message: 'Please enter a valid Nepali phone number' }),
  email: z
    .union([z.literal(''), z.email()])
    .nullish()
    .transform((v) => v || null),
  motorcycleSlug: z.string().trim().min(1),
  preferredDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Please enter a valid date (YYYY-MM-DD)')
    .refine((v) => {
      const d = new Date(`${v}T00:00:00Z`);
      return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
    }, 'Please enter a valid date (YYYY-MM-DD)')
    .refine((v) => v >= todayIso(), { message: 'Please choose a date from today onwards' }),
  message: z.string().trim().max(2000, 'Message is too long').default(''),
});

export async function POST(req: NextRequest) {
  try {
    if (!rateLimit(`testride:${clientIp(req)}`, 5, 60_000)) {
      return jsonError('Too many submissions — please try again shortly', 429);
    }

    const parsed = bodySchema.safeParse(await readJson(req));
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? 'Invalid submission', 400);
    }
    const { name, phone, email, motorcycleSlug, preferredDate, message } = parsed.data;

    const motorcycle = await db.motorcycle.findFirst({
      where: { slug: motorcycleSlug, publishStatus: 'PUBLISHED' },
    });
    if (!motorcycle) return jsonError('Please choose a motorcycle', 400);

    const refLabel = `${motorcycle.brand} ${motorcycle.name}`.trim();
    const showroom = await db.siteContent.findUnique({ where: { key: 'showroom_email' } });
    const toEmail = showroom?.value?.trim() || FALLBACK_SHOWROOM_EMAIL;
    const subject = `[Test ride booking] ${name} — ${refLabel}`;
    const bodyText = [
      'New test ride booking from the website.',
      '',
      `Name: ${name}`,
      `Phone: ${phone}`,
      `Email: ${email ?? '—'}`,
      `Motorcycle: ${refLabel} (${motorcycleSlug})`,
      `Preferred date: ${preferredDate}`,
      '',
      'Message:',
      message || '—',
    ].join('\n');

    const created = await db.$transaction(async (tx) => {
      const inquiry = await tx.inquiry.create({
        data: {
          type: 'TEST_RIDE',
          name,
          phone,
          email,
          message,
          refType: 'MOTORCYCLE',
          refSlug: motorcycleSlug,
          refLabel,
          preferredDate,
          history: JSON.stringify([
            { at: new Date().toISOString(), action: 'Submitted via website test-ride form', by: 'Customer' },
          ]),
        },
      });
      await tx.emailNotification.create({
        data: { toEmail, subject, body: bodyText },
      });
      return inquiry;
    });

    return json({ ok: true, id: created.id }, 201);
  } catch (error) {
    console.error('POST /api/public/test-rides failed:', error);
    return jsonError('Internal server error', 500);
  }
}
