// Shared API contracts between the backend routes and both surfaces
// (public website + staff dashboard). Both frontend agents and the API agent
// code against these types.

import type { AvailabilityKey } from './public-status';

// ─── Website client-side routes (single-page app) ─────────────────────

export type WebsitePage =
  | 'home'
  | 'motorcycles'
  | 'motorcycle-detail'
  | 'accessories'
  | 'parts'
  | 'product-detail'
  | 'after-sales'
  | 'about'
  | 'test-ride'
  | 'contact';

export interface WebsiteRoute {
  page: WebsitePage;
  slug?: string;
  prefillSlug?: string;
  /** Optional category pre-filter for the accessories / parts listing. */
  category?: string;
}

// ─── Auth ─────────────────────────────────────────────────────────────

export type StaffRole = 'OWNER' | 'MANAGER' | 'SALESPERSON' | 'INVENTORY_MGR' | 'PARTS_MGR';

export interface PublicStaff {
  id: string;
  name: string;
  email: string;
  role: string;
}

// ─── Public website payloads (approved-for-display fields only) ───────

export interface PublicMotorcycle {
  id: string;
  slug: string;
  brand: string;
  name: string;
  category: string;
  year: number;
  priceNpr: number;
  description: string;
  images: string[];
  colors: { name: string; hex: string; image?: string }[];
  keySpecs: Record<string, string>;
  fullSpecs: Record<string, Record<string, string>>;
  availability: AvailabilityKey;
  availabilityLabel: string;
  featured: boolean;
  seoTitle?: string;
  seoDescription?: string;
  createdAt: string;
}

export interface PublicProduct {
  id: string;
  slug: string;
  kind: 'ACCESSORY' | 'PART';
  sku: string;
  name: string;
  category: string;
  description: string;
  image: string;
  priceNpr: number;
  stockLabel: string;
  inStock: boolean;
  compatibleWith: string[];
  featured: boolean;
  createdAt: string;
}

export interface PublicMotorcycleDetail {
  motorcycle: PublicMotorcycle;
  related: PublicMotorcycle[];
  preview: boolean;
}

export interface PublicProductDetail {
  product: PublicProduct;
  related: PublicProduct[];
}

// ─── Admin payloads (internal fields; access controlled) ──────────────

export interface AdminMotorcycle extends Omit<PublicMotorcycle, 'availability' | 'availabilityLabel'> {
  unitsInStock: number;
  stockStatus: string;
  publishStatus: string;
  internalNotes?: string | null;
  updatedAt: string;
}

export interface AdminProduct extends Omit<PublicProduct, 'stockLabel' | 'inStock'> {
  barcode?: string | null;
  costNpr?: number | null; // stripped unless role can(cost.view)
  supplier?: string | null; // stripped unless role can(cost.view)
  qtyOnHand: number;
  minStock: number;
  publishStatus: string;
  updatedAt: string;
}

export interface StockMovementView {
  id: string;
  type: string;
  qtyDelta: number;
  refDoc?: string | null;
  note?: string | null;
  staffName?: string | null;
  createdAt: string;
}

export interface InquiryHistoryEntry {
  at: string;
  action: string;
  by?: string;
}

export interface AdminInquiry {
  id: string;
  type: string;
  name: string;
  phone: string;
  email?: string | null;
  message: string;
  refType?: string | null;
  refSlug?: string | null;
  refLabel?: string | null;
  preferredDate?: string | null;
  status: string;
  assignedTo?: string | null;
  internalNotes: string;
  history: InquiryHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface AuditEntry {
  id: string;
  staffName: string;
  staffRole: string;
  action: string;
  entityType: string;
  entityId: string;
  entityLabel: string;
  details: string;
  createdAt: string;
}

export interface EmailEntry {
  id: string;
  toEmail: string;
  subject: string;
  body: string;
  status: string;
  createdAt: string;
}

export interface AdminStaffInfo {
  id: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
  createdAt: string;
}

export interface DashboardStats {
  motorcycles: {
    total: number;
    published: number;
    draft: number;
    available: number;
    reserved: number;
    sold: number;
    inTransit: number;
  };
  products: { accessories: number; parts: number; published: number; lowStock: number; outOfStock: number };
  inquiries: { total: number; new: number; today: number; converted: number };
  testRides: { upcoming: number; unscheduledNew: number };
  recentInquiries: AdminInquiry[];
  pendingPublish: AdminMotorcycle[];
  lowStockProducts: AdminProduct[];
  recentAudit: AuditEntry[];
}

// ─── Website content (G) ──────────────────────────────────────────────

export type SiteContentMap = Record<string, string>;

export const SITE_CONTENT_KEYS = [
  'announcement_text',
  'announcement_active',
  'hero_kicker',
  'hero_title',
  'hero_subtitle',
  'hero_image',
  // Homepage events (3 slots) — rendered above the featured section
  'event1_title',
  'event1_date',
  'event1_location',
  'event1_text',
  'event1_image',
  'event2_title',
  'event2_date',
  'event2_location',
  'event2_text',
  'event2_image',
  'event3_title',
  'event3_date',
  'event3_location',
  'event3_text',
  'event3_image',
  'showroom_name',
  'showroom_address',
  'showroom_phone',
  'showroom_whatsapp',
  'showroom_email',
  'showroom_hours',
  'showroom_map_url',
  'social_facebook',
  'social_instagram',
  'about_title',
  'about_text',
  // After Sales page — hero, image, 4 service slots, warranty band, booking
  // block + workshop hours. Empty slots hide their section on the page.
  'aftersales_kicker',
  'aftersales_title',
  'aftersales_text',
  'aftersales_image',
  'aftersales_service1_title',
  'aftersales_service1_text',
  'aftersales_service2_title',
  'aftersales_service2_text',
  'aftersales_service3_title',
  'aftersales_service3_text',
  'aftersales_service4_title',
  'aftersales_service4_text',
  'aftersales_warranty_title',
  'aftersales_warranty_text',
  'aftersales_booking_title',
  'aftersales_booking_text',
  'workshop_hours',
  'footer_note',
] as const;
