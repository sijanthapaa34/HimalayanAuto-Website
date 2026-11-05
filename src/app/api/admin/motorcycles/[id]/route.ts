// Admin motorcycle detail: read, update (partial), delete. Publish-status
// changes additionally require 'motorcycles.publish'.

import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { json, jsonError, readJson, requireStaff } from '@/lib/api-utils';
import { can } from '@/lib/rbac';
import { PUBLISH_STATUSES, STOCK_STATUSES } from '@/lib/public-status';
import { slugify, toAdminMotorcycle } from '@/lib/serialize';
import { invalidatePublicCache } from '@/lib/cache';
import { logAudit } from '@/lib/audit';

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

// Same fields as create, all optional. seo/internalNotes accept null to clear.
const motorcycleUpdateSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters'),
    category: z.string().trim().min(1, 'Category is required'),
    year: z.number().int().min(2000).max(2035),
    priceNpr: z.number().positive('Price must be greater than 0'),
    description: z.string(),
    images: z.array(z.string()),
    colors: z.array(colorSchema),
    keySpecs: z.record(z.string(), z.string()),
    fullSpecs: z.record(z.string(), z.record(z.string(), z.string())),
    tagline: z.string().max(200),
    engineImage: z.string().max(500),
    designImages: z.array(z.string()),
    lifestyleImages: z.array(z.string()),
    features: z.array(featureSchema),
    heroCallouts: z.array(heroCalloutSchema),
    unitsInStock: z.number().int().min(0),
    stockStatus: z.enum(STOCK_STATUSES),
    featured: z.boolean(),
    manualUrl: z.string().trim().max(500),
    seoTitle: z.string().max(200).nullish(),
    seoDescription: z.string().max(300).nullish(),
    internalNotes: z.string().max(5000).nullish(),
    publishStatus: z.enum(PUBLISH_STATUSES),
    slug: z.string().max(100),
  })
  .partial();

interface MotorcycleUpdates {
  name?: string;
  category?: string;
  year?: number;
  priceNpr?: number;
  description?: string;
  images?: string;
  colors?: string;
  keySpecs?: string;
  fullSpecs?: string;
  tagline?: string;
  engineImage?: string;
  designImages?: string;
  lifestyleImages?: string;
  features?: string;
  heroCallouts?: string;
  unitsInStock?: number;
  stockStatus?: string;
  featured?: boolean;
  manualUrl?: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  internalNotes?: string | null;
  slug?: string;
  publishStatus?: string;
}

async function getRow(id: string) {
  return db.motorcycle.findUnique({ where: { id } });
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireStaff(req, 'motorcycles.view');
    if (!auth.ok) return auth.response;

    const { id } = await params;
    const row = await getRow(id);
    if (!row) return jsonError('Motorcycle not found', 404);

    return json({ motorcycle: toAdminMotorcycle(row) });
  } catch (error) {
    console.error('GET /api/admin/motorcycles/[id] failed:', error);
    return jsonError('Internal server error', 500);
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireStaff(req, 'motorcycles.edit');
    if (!auth.ok) return auth.response;
    const { staff } = auth;

    const { id } = await params;
    const row = await getRow(id);
    if (!row) return jsonError('Motorcycle not found', 404);

    const parsed = motorcycleUpdateSchema.safeParse(await readJson(req));
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? 'Invalid request body', 400);
    }
    const d = parsed.data;

    if (
      d.publishStatus !== undefined &&
      d.publishStatus !== row.publishStatus &&
      !can(staff.role, 'motorcycles.publish')
    ) {
      return jsonError('You do not have permission to change publish status', 403);
    }

    const updates: MotorcycleUpdates = {};
    const changed: string[] = [];
    const track = <K extends keyof MotorcycleUpdates>(key: K, next: MotorcycleUpdates[K] | undefined, current: MotorcycleUpdates[K]) => {
      if (next === undefined) return;
      if (next !== current) {
        updates[key] = next;
        changed.push(key);
      }
    };

    track('name', d.name, row.name);
    track('category', d.category, row.category);
    track('year', d.year, row.year);
    track('priceNpr', d.priceNpr, row.priceNpr);
    track('description', d.description, row.description);
    if (d.images !== undefined && JSON.stringify(d.images) !== row.images) {
      updates.images = JSON.stringify(d.images);
      changed.push('images');
    }
    if (d.colors !== undefined && JSON.stringify(d.colors) !== row.colors) {
      updates.colors = JSON.stringify(d.colors);
      changed.push('colors');
    }
    if (d.keySpecs !== undefined && JSON.stringify(d.keySpecs) !== row.keySpecs) {
      updates.keySpecs = JSON.stringify(d.keySpecs);
      changed.push('keySpecs');
    }
    if (d.fullSpecs !== undefined && JSON.stringify(d.fullSpecs) !== row.fullSpecs) {
      updates.fullSpecs = JSON.stringify(d.fullSpecs);
      changed.push('fullSpecs');
    }
    track('tagline', d.tagline, row.tagline);
    track('engineImage', d.engineImage, row.engineImage);
    if (d.designImages !== undefined && JSON.stringify(d.designImages) !== row.designImages) {
      updates.designImages = JSON.stringify(d.designImages);
      changed.push('designImages');
    }
    if (d.lifestyleImages !== undefined && JSON.stringify(d.lifestyleImages) !== row.lifestyleImages) {
      updates.lifestyleImages = JSON.stringify(d.lifestyleImages);
      changed.push('lifestyleImages');
    }
    if (d.features !== undefined && JSON.stringify(d.features) !== row.features) {
      updates.features = JSON.stringify(d.features);
      changed.push('features');
    }
    if (d.heroCallouts !== undefined && JSON.stringify(d.heroCallouts) !== row.heroCallouts) {
      updates.heroCallouts = JSON.stringify(d.heroCallouts);
      changed.push('heroCallouts');
    }
    track('unitsInStock', d.unitsInStock, row.unitsInStock);
    track('stockStatus', d.stockStatus, row.stockStatus);
    track('featured', d.featured, row.featured);
    track('manualUrl', d.manualUrl, row.manualUrl);
    // Note: explicit null clears the field (absent = no change).
    track('seoTitle', d.seoTitle, row.seoTitle);
    track('seoDescription', d.seoDescription, row.seoDescription);
    track('internalNotes', d.internalNotes, row.internalNotes);
    track('publishStatus', d.publishStatus, row.publishStatus);

    if (d.slug !== undefined && slugify(d.slug) !== row.slug) {
      // Re-uniquify when the slug itself changes.
      let candidate = slugify(d.slug);
      let n = 1;
      for (;;) {
        const existing = await db.motorcycle.findUnique({ where: { slug: candidate } });
        if (!existing || existing.id === row.id) break;
        n += 1;
        candidate = `${slugify(d.slug)}-${n}`;
      }
      updates.slug = candidate;
      changed.push('slug');
    }

    if (changed.length === 0) {
      return json({ motorcycle: toAdminMotorcycle(row) });
    }

    const updated = await db.motorcycle.update({ where: { id: row.id }, data: updates });

    await logAudit({
      staffName: staff.name,
      staffRole: staff.role,
      action: 'UPDATE',
      entityType: 'Motorcycle',
      entityId: row.id,
      entityLabel: updated.name,
      details: changed.join(', '),
    });
    invalidatePublicCache();

    return json({ motorcycle: toAdminMotorcycle(updated) });
  } catch (error) {
    console.error('PUT /api/admin/motorcycles/[id] failed:', error);
    return jsonError('Internal server error', 500);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireStaff(req, 'motorcycles.delete');
    if (!auth.ok) return auth.response;
    const { staff } = auth;

    const { id } = await params;
    const row = await getRow(id);
    if (!row) return jsonError('Motorcycle not found', 404);

    await db.motorcycle.delete({ where: { id: row.id } });

    await logAudit({
      staffName: staff.name,
      staffRole: staff.role,
      action: 'DELETE',
      entityType: 'Motorcycle',
      entityId: row.id,
      entityLabel: row.name,
    });
    invalidatePublicCache();

    return json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/admin/motorcycles/[id] failed:', error);
    return jsonError('Internal server error', 500);
  }
}
