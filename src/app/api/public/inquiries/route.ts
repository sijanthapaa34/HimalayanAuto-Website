// Public inquiry submission (motorcycles, accessories, parts, general,
// callback). Rate limited; every submission also lands in the email outbox.

import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { clientIp, json, jsonError, rateLimit, readJson } from '@/lib/api-utils';
import { isValidNepalPhone } from '@/lib/format';

export const dynamic = 'force-dynamic';

const FALLBACK_SHOWROOM_EMAIL = 'sales@cfmotopokhara.com.np';

const bodySchema = z.object({
  type: z.enum(['MOTORCYCLE', 'ACCESSORY', 'PART', 'GENERAL', 'CALLBACK']),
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
  message: z.string().trim().max(2000, 'Message is too long').default(''),
  refType: z.enum(['MOTORCYCLE', 'PRODUCT']).optional(),
  refSlug: z.string().trim().max(200).optional(),
  refLabel: z.string().trim().max(200).optional(),
});

export async function POST(req: NextRequest) {
  try {
    if (!rateLimit(`inq:${clientIp(req)}`, 5, 60_000)) {
      return jsonError('Too many submissions — please try again shortly', 429);
    }

    const parsed = bodySchema.safeParse(await readJson(req));
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? 'Invalid submission', 400);
    }
    const { type, name, phone, email, message, refType, refSlug } = parsed.data;

    // Verify the referenced item exists (published only) and pin its label.
    let refLabel = parsed.data.refLabel;
    if (refSlug && refType === 'MOTORCYCLE') {
      const motorcycle = await db.motorcycle.findFirst({
        where: { slug: refSlug, publishStatus: 'PUBLISHED' },
      });
      if (!motorcycle) return jsonError('Referenced motorcycle was not found', 400);
      refLabel = motorcycle.name;
    } else if (refSlug && refType === 'PRODUCT') {
      const product = await db.product.findFirst({
        where: { slug: refSlug, publishStatus: 'PUBLISHED' },
      });
      if (!product) return jsonError('Referenced product was not found', 400);
      refLabel = product.name;
    }

    const showroom = await db.siteContent.findUnique({ where: { key: 'showroom_email' } });
    const toEmail = showroom?.value?.trim() || FALLBACK_SHOWROOM_EMAIL;
    const subject = `[${type.replace('_', ' ')} inquiry] ${name}${refLabel ? ` — ${refLabel}` : ''}`;
    const bodyText = [
      'New website inquiry received.',
      '',
      `Type: ${type.replace('_', ' ')}`,
      `Name: ${name}`,
      `Phone: ${phone}`,
      `Email: ${email ?? '—'}`,
      refLabel ? `Interested in: ${refLabel}${refSlug ? ` (${refSlug})` : ''}` : null,
      '',
      'Message:',
      message || '—',
    ]
      .filter((line): line is string => line !== null)
      .join('\n');

    const created = await db.$transaction(async (tx) => {
      const inquiry = await tx.inquiry.create({
        data: {
          type,
          name,
          phone,
          email,
          message,
          refType,
          refSlug,
          refLabel,
          history: JSON.stringify([
            { at: new Date().toISOString(), action: 'Submitted via website inquiry form', by: 'Customer' },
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
    console.error('POST /api/public/inquiries failed:', error);
    return jsonError('Internal server error', 500);
  }
}
