// Admin motorcycle catalog: list + create. All endpoints require an
// authenticated staff session; publishing beyond DRAFT requires the
// dedicated 'motorcycles.publish' permission.

import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { json, jsonError, readJson, requireStaff } from '@/lib/api-utils';
import { can } from '@/lib/rbac';
import { PUBLISH_STATUSES, STOCK_STATUSES } from '@/lib/public-status';
import { slugify, toAdminMotorcycle } from '@/lib/serialize';
import { invalidatePublicCache } from '@/lib/cache';
import { logAudit } from '@/lib/audit';
import type { AdminMotorcycle } from '@/lib/types';

export const dynamic = 'force-dynamic';

const colorSchema = z.object({
  name: z.string().trim().min(1),
  hex: z.string().regex(/^#[0-9a-fA-F]{3,8}$/, 'Invalid color hex value'),
  image: z.string().optional(),
});

const featureSchema = z.object({
  title: z.string().trim().min(1),
  description: z.string(),
  image: z.string().optional(),
});

const heroCalloutSchema = z.object({
  label: z.string().trim().min(1),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
});

const motorcycleBodySchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  category: z.string().trim().min(1, 'Category is required'),
  year: z.number().int().min(2000).max(2035),
  priceNpr: z.number().positive('Price must be greater than 0'),
  description: z.string().default(''),
  images: z.array(z.string()).default([]),
  colors: z.array(colorSchema).default([]),
  keySpecs: z.record(z.string(), z.string()).default({}),
  fullSpecs: z.record(z.string(), z.record(z.string(), z.string())).default({}),
  tagline: z.string().max(200).default(''),
  engineImage: z.string().max(500).default(''),
  designImages: z.array(z.string()).default([]),
  lifestyleImages: z.array(z.string()).default([]),
  features: z.array(featureSchema).default([]),
  heroCallouts: z.array(heroCalloutSchema).default([]),
  unitsInStock: z.number().int().min(0).default(0),
  stockStatus: z.enum(STOCK_STATUSES).default('AVAILABLE'),
  featured: z.boolean().default(false),
  manualUrl: z.string().trim().max(500).default(''),
  seoTitle: z.string().max(200).nullish(),
  seoDescription: z.string().max(300).nullish(),
  internalNotes: z.string().max(5000).nullish(),
  publishStatus: z.enum(PUBLISH_STATUSES).optional(),
  slug: z.string().max(100).optional(),
});

/** First free slug derived from `base` (collision → -2, -3, …). */
async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
  let candidate = base;
  let n = 1;
  for (;;) {
    const existing = await db.motorcycle.findUnique({ where: { slug: candidate } });
    if (!existing || existing.id === excludeId) return candidate;
    n += 1;
    candidate = `${base}-${n}`;
  }
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireStaff(req, 'motorcycles.view');
    if (!auth.ok) return auth.response;

    const sp = req.nextUrl.searchParams;
    const publishStatus = sp.get('publishStatus') || undefined;
    const stockStatus = sp.get('stockStatus') || undefined;
    const q = sp.get('q')?.trim().toLowerCase() || '';

    const rows = await db.motorcycle.findMany({
      where: {
        ...(publishStatus ? { publishStatus } : {}),
        ...(stockStatus ? { stockStatus } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });

    const motorcycles: AdminMotorcycle[] = rows
      .filter((r) => (q ? `${r.name} ${r.slug} ${r.category}`.toLowerCase().includes(q) : true))
      .map(toAdminMotorcycle);

    return json({ motorcycles });
  } catch (error) {
    console.error('GET /api/admin/motorcycles failed:', error);
    return jsonError('Internal server error', 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireStaff(req, 'motorcycles.edit');
    if (!auth.ok) return auth.response;
    const { staff } = auth;

    const parsed = motorcycleBodySchema.safeParse(await readJson(req));
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? 'Invalid request body', 400);
    }
    const data = parsed.data;

    if (data.publishStatus && data.publishStatus !== 'DRAFT' && !can(staff.role, 'motorcycles.publish')) {
      return jsonError('You do not have permission to publish motorcycles', 403);
    }

    const slug = await uniqueSlug(slugify(data.slug || data.name));
    const row = await db.motorcycle.create({
      data: {
        slug,
        name: data.name,
        category: data.category,
        year: data.year,
        priceNpr: data.priceNpr,
        description: data.description,
        images: JSON.stringify(data.images),
        colors: JSON.stringify(data.colors),
        keySpecs: JSON.stringify(data.keySpecs),
        fullSpecs: JSON.stringify(data.fullSpecs),
        tagline: data.tagline,
        engineImage: data.engineImage,
        designImages: JSON.stringify(data.designImages),
        lifestyleImages: JSON.stringify(data.lifestyleImages),
        features: JSON.stringify(data.features),
        heroCallouts: JSON.stringify(data.heroCallouts),
        unitsInStock: data.unitsInStock,
        stockStatus: data.stockStatus,
        featured: data.featured,
        manualUrl: data.manualUrl,
        seoTitle: data.seoTitle ?? null,
        seoDescription: data.seoDescription ?? null,
        internalNotes: data.internalNotes ?? null,
        ...(data.publishStatus ? { publishStatus: data.publishStatus } : {}),
      },
    });

    await logAudit({
      staffName: staff.name,
      staffRole: staff.role,
      action: 'CREATE',
      entityType: 'Motorcycle',
      entityId: row.id,
      entityLabel: row.name,
      details: `slug: ${row.slug}`,
    });
    invalidatePublicCache();

    return json({ motorcycle: toAdminMotorcycle(row) }, 201);
  } catch (error) {
    console.error('POST /api/admin/motorcycles failed:', error);
    return jsonError('Internal server error', 500);
  }
}
