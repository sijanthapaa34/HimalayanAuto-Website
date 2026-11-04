// Pure, shared (client + server safe) domain rules for public availability.
// The PUBLIC website availability is always DERIVED on the backend from the
// internal stock state — never set manually and never trusted from the client.

export const STOCK_STATUSES = [
  'AVAILABLE',
  'RESERVED',
  'SOLD',
  'IN_TRANSIT',
  'UNDER_INSPECTION',
  'UNAVAILABLE',
] as const;
export type StockStatus = (typeof STOCK_STATUSES)[number];

export const PUBLISH_STATUSES = ['DRAFT', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED'] as const;
export type PublishStatus = (typeof PUBLISH_STATUSES)[number];

export const INQUIRY_STATUSES = ['NEW', 'CONTACTED', 'ASSIGNED', 'IN_PROGRESS', 'CONVERTED', 'CLOSED'] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

export const INQUIRY_TYPES = ['TEST_RIDE', 'MOTORCYCLE', 'ACCESSORY', 'PART', 'GENERAL', 'CALLBACK'] as const;
export type InquiryType = (typeof INQUIRY_TYPES)[number];

export const MOVEMENT_TYPES = ['RECEIVE', 'ISSUE', 'ADJUST', 'DAMAGE', 'RETURN'] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

export const STOCK_STATUS_LABELS: Record<string, string> = {
  AVAILABLE: 'Available',
  RESERVED: 'Reserved',
  SOLD: 'Sold',
  IN_TRANSIT: 'In transit',
  UNDER_INSPECTION: 'Under inspection',
  UNAVAILABLE: 'Unavailable',
};

export const PUBLISH_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Draft',
  PUBLISHED: 'Published',
  UNPUBLISHED: 'Unpublished',
  ARCHIVED: 'Archived',
};

export const INQUIRY_STATUS_LABELS: Record<string, string> = {
  NEW: 'New',
  CONTACTED: 'Contacted',
  ASSIGNED: 'Assigned',
  IN_PROGRESS: 'In progress',
  CONVERTED: 'Converted',
  CLOSED: 'Closed',
};

export const INQUIRY_TYPE_LABELS: Record<string, string> = {
  TEST_RIDE: 'Test ride',
  MOTORCYCLE: 'Motorcycle',
  ACCESSORY: 'Accessory',
  PART: 'Spare part',
  GENERAL: 'General',
  CALLBACK: 'Callback',
};

export const MOVEMENT_TYPE_LABELS: Record<string, string> = {
  RECEIVE: 'Received',
  ISSUE: 'Issued',
  ADJUST: 'Adjustment',
  DAMAGE: 'Damage',
  RETURN: 'Return',
};

export const CATEGORY_LABELS: Record<string, string> = {
  NAKED: 'Naked',
  ADVENTURE: 'Adventure Touring',
  SUPERSPORT: 'Supersport',
  DUAL_SPORT: 'Dual-sport',
  ATV: 'ATV',
  ELECTRIC: 'Electric',
};

/** Public-facing motorcycle availability keys (what customers may see). */
export type AvailabilityKey = 'AVAILABLE' | 'LIMITED' | 'RESERVED' | 'SOLD' | 'CONTACT';

export interface AvailabilityInfo {
  key: AvailabilityKey;
  label: string;
}

/**
 * Derive the public availability of a motorcycle from its INTERNAL stock state.
 * Internal purchasing costs and confidential details are never part of this.
 */
export function motorcycleAvailability(m: {
  stockStatus: string;
  unitsInStock: number;
}): AvailabilityInfo {
  if (m.stockStatus === 'SOLD') return { key: 'SOLD', label: 'Sold' };
  if (m.stockStatus === 'RESERVED') return { key: 'RESERVED', label: 'Reserved' };
  if (m.stockStatus === 'IN_TRANSIT') return { key: 'LIMITED', label: 'Incoming — limited availability' };
  if (m.stockStatus === 'UNDER_INSPECTION' || m.stockStatus === 'UNAVAILABLE')
    return { key: 'CONTACT', label: 'Contact showroom' };
  // AVAILABLE
  if (m.unitsInStock <= 0) return { key: 'CONTACT', label: 'Contact showroom' };
  if (m.unitsInStock === 1) return { key: 'LIMITED', label: 'Limited availability' };
  return { key: 'AVAILABLE', label: 'Available for purchase' };
}

/** Public stock label for accessories / spare parts, derived from qtyOnHand. */
export function productStock(qty: number): { label: string; inStock: boolean } {
  if (qty <= 0) return { label: 'Out of stock', inStock: false };
  if (qty <= 3) return { label: `Only ${qty} left`, inStock: true };
  return { label: 'In stock', inStock: true };
}

export function isLowStock(qtyOnHand: number, minStock: number): boolean {
  return qtyOnHand <= minStock;
}
