// Server-only serialization helpers: convert Prisma rows into the exact
// API contract shapes defined in @/lib/types. Public serializers DERIVE
// availability from internal stock state and NEVER include internal-only
// fields (costNpr, supplier, internalNotes, minStock, raw quantities).

import type { Inquiry, Motorcycle, Product, Staff, StockMovement } from '@prisma/client';
import type {
  AdminInquiry,
  AdminMotorcycle,
  AdminProduct,
  AdminStaffInfo,
  HeroCallout,
  InquiryHistoryEntry,
  MotoFeature,
  PublicMotorcycle,
  PublicProduct,
  StockMovementView,
} from '@/lib/types';
import { motorcycleAvailability, productStock } from '@/lib/public-status';

// ─── JSON column parse helpers (SQLite stores these as strings) ────────

export function parseJsonArray<T>(raw: string | null | undefined, fallback: T[]): T[] {
  if (!raw) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

export function parseJsonObject<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as T)
      : fallback;
  } catch {
    return fallback;
  }
}

export type ColorOption = { name: string; hex: string; image?: string };

export function parseImages(raw: string): string[] {
  return parseJsonArray<string>(raw, []).filter((v): v is string => typeof v === 'string');
}

export function parseColors(raw: string): ColorOption[] {
  return parseJsonArray<ColorOption>(raw, []).filter(
    (v): v is ColorOption =>
      v !== null && typeof v === 'object' && typeof v.name === 'string' && typeof v.hex === 'string',
  );
}

export function parseFeatures(raw: string): MotoFeature[] {
  return parseJsonArray<MotoFeature>(raw, []).filter(
    (v): v is MotoFeature =>
      v !== null &&
      typeof v === 'object' &&
      typeof v.title === 'string' &&
      typeof v.description === 'string',
  );
}

export function parseHeroCallouts(raw: string): HeroCallout[] {
  return parseJsonArray<HeroCallout>(raw, []).filter(
    (v): v is HeroCallout =>
      v !== null &&
      typeof v === 'object' &&
      typeof v.label === 'string' &&
      typeof v.x === 'number' &&
      Number.isFinite(v.x) &&
      typeof v.y === 'number' &&
      Number.isFinite(v.y),
  );
}

export function parseKeySpecs(raw: string): Record<string, string> {
  return parseJsonObject<Record<string, string>>(raw, {});
}

export function parseFullSpecs(raw: string): Record<string, Record<string, string>> {
  return parseJsonObject<Record<string, Record<string, string>>>(raw, {});
}

export function parseCompatibleWith(raw: string): string[] {
  return parseJsonArray<string>(raw, []).filter((v): v is string => typeof v === 'string');
}

export function parseHistory(raw: string): InquiryHistoryEntry[] {
  return parseJsonArray<InquiryHistoryEntry>(raw, []).filter(
    (v): v is InquiryHistoryEntry =>
      v !== null && typeof v === 'object' && typeof v.at === 'string' && typeof v.action === 'string',
  );
}

// ─── Slug helper ───────────────────────────────────────────────────────

/** URL-safe slug: lowercase, alnum + dashes. Falls back to 'item'. */
export function slugify(s: string): string {
  const slug = s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return slug || 'item';
}

// ─── Motorcycles ───────────────────────────────────────────────────────

/** Public shape — availability derived from internal stock, internals stripped. */
export function toPublicMotorcycle(row: Motorcycle): PublicMotorcycle {
  const availability = motorcycleAvailability({
    stockStatus: row.stockStatus,
    unitsInStock: row.unitsInStock,
  });
  return {
    id: row.id,
    slug: row.slug,
    brand: row.brand,
    name: row.name,
    category: row.category,
    year: row.year,
    priceNpr: row.priceNpr,
    description: row.description,
    images: parseImages(row.images),
    colors: parseColors(row.colors),
    keySpecs: parseKeySpecs(row.keySpecs),
    fullSpecs: parseFullSpecs(row.fullSpecs),
    tagline: row.tagline,
    engineImage: row.engineImage,
    designImages: parseImages(row.designImages),
    lifestyleImages: parseImages(row.lifestyleImages),
    features: parseFeatures(row.features),
    heroCallouts: parseHeroCallouts(row.heroCallouts),
    availability: availability.key,
    availabilityLabel: availability.label,
    featured: row.featured,
    manualUrl: row.manualUrl,
    seoTitle: row.seoTitle ?? undefined,
    seoDescription: row.seoDescription ?? undefined,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Admin shape — internal stock/publish state, no derived availability. */
export function toAdminMotorcycle(row: Motorcycle): AdminMotorcycle {
  return {
    id: row.id,
    slug: row.slug,
    brand: row.brand,
    name: row.name,
    category: row.category,
    year: row.year,
    priceNpr: row.priceNpr,
    description: row.description,
    images: parseImages(row.images),
    colors: parseColors(row.colors),
    keySpecs: parseKeySpecs(row.keySpecs),
    fullSpecs: parseFullSpecs(row.fullSpecs),
    tagline: row.tagline,
    engineImage: row.engineImage,
    designImages: parseImages(row.designImages),
    lifestyleImages: parseImages(row.lifestyleImages),
    features: parseFeatures(row.features),
    heroCallouts: parseHeroCallouts(row.heroCallouts),
    featured: row.featured,
    manualUrl: row.manualUrl,
    seoTitle: row.seoTitle ?? undefined,
    seoDescription: row.seoDescription ?? undefined,
    createdAt: row.createdAt.toISOString(),
    unitsInStock: row.unitsInStock,
    stockStatus: row.stockStatus,
    publishStatus: row.publishStatus,
    internalNotes: row.internalNotes,
    updatedAt: row.updatedAt.toISOString(),
  };
}

// ─── Products ──────────────────────────────────────────────────────────

/** Public shape — stock label derived from qtyOnHand, cost/supplier stripped. */
export function toPublicProduct(row: Product): PublicProduct {
  const stock = productStock(row.qtyOnHand);
  return {
    id: row.id,
    slug: row.slug,
    kind: row.kind === 'PART' ? 'PART' : 'ACCESSORY',
    sku: row.sku,
    name: row.name,
    category: row.category,
    description: row.description,
    image: row.image,
    priceNpr: row.priceNpr,
    stockLabel: stock.label,
    inStock: stock.inStock,
    compatibleWith: parseCompatibleWith(row.compatibleWith),
    featured: row.featured,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Admin shape — costNpr/supplier only included when the role may see cost. */
export function toAdminProduct(row: Product, includeCost: boolean): AdminProduct {
  const base: AdminProduct = {
    id: row.id,
    slug: row.slug,
    kind: row.kind === 'PART' ? 'PART' : 'ACCESSORY',
    sku: row.sku,
    name: row.name,
    category: row.category,
    description: row.description,
    image: row.image,
    priceNpr: row.priceNpr,
    compatibleWith: parseCompatibleWith(row.compatibleWith),
    featured: row.featured,
    createdAt: row.createdAt.toISOString(),
    barcode: row.barcode,
    qtyOnHand: row.qtyOnHand,
    minStock: row.minStock,
    publishStatus: row.publishStatus,
    updatedAt: row.updatedAt.toISOString(),
  };
  if (!includeCost) return base;
  return { ...base, costNpr: row.costNpr, supplier: row.supplier };
}

// ─── Inquiries / staff / movements ─────────────────────────────────────

export function toAdminInquiry(row: Inquiry): AdminInquiry {
  return {
    id: row.id,
    type: row.type,
    name: row.name,
    phone: row.phone,
    email: row.email,
    message: row.message,
    refType: row.refType,
    refSlug: row.refSlug,
    refLabel: row.refLabel,
    preferredDate: row.preferredDate,
    status: row.status,
    assignedTo: row.assignedTo,
    internalNotes: row.internalNotes,
    history: parseHistory(row.history),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toAdminStaff(row: Staff): AdminStaffInfo {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    active: row.active,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toStockMovementView(row: StockMovement): StockMovementView {
  return {
    id: row.id,
    type: row.type,
    qtyDelta: row.qtyDelta,
    refDoc: row.refDoc,
    note: row.note,
    staffName: row.staffName,
    createdAt: row.createdAt.toISOString(),
  };
}
