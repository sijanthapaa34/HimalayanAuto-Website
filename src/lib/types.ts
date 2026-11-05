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
  | 'owners-manual'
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

/** A "Features & technology" chapter on the detail page. */
export interface MotoFeature {
  title: string;
  description: string;
  image?: string;
}

/** A callout pin positioned over the hero photo (x/y in % of the image). */
export interface HeroCallout {
  label: string;
  x: number;
  y: number;
}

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
  tagline: string;
  engineImage: string;
  designImages: string[];
  lifestyleImages: string[];
  features: MotoFeature[];
  heroCallouts: HeroCallout[];
  availability: AvailabilityKey;
  availabilityLabel: string;
  featured: boolean;
  manualUrl: string;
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
  // After Sales page — hero, 10 "Know More" photo tiles (rows of 4/3/3),
  // warranty band, support FAQ (categories + questions) and booking block.
  // A tile with an empty title hides itself; the FAQ section hides when no
  // question slots are filled.
  'aftersales_kicker',
  'aftersales_title',
  'aftersales_text',
  'aftersales_image',
  'aftersales_service1_title',
  'aftersales_service1_text',
  'aftersales_service1_image',
  'aftersales_service1_link',
  'aftersales_service2_title',
  'aftersales_service2_text',
  'aftersales_service2_image',
  'aftersales_service2_link',
  'aftersales_service3_title',
  'aftersales_service3_text',
  'aftersales_service3_image',
  'aftersales_service3_link',
  'aftersales_service4_title',
  'aftersales_service4_text',
  'aftersales_service4_image',
  'aftersales_service4_link',
  'aftersales_service5_title',
  'aftersales_service5_text',
  'aftersales_service5_image',
  'aftersales_service5_link',
  'aftersales_service6_title',
  'aftersales_service6_text',
  'aftersales_service6_image',
  'aftersales_service6_link',
  'aftersales_service7_title',
  'aftersales_service7_text',
  'aftersales_service7_image',
  'aftersales_service7_link',
  'aftersales_service8_title',
  'aftersales_service8_text',
  'aftersales_service8_image',
  'aftersales_service8_link',
  'aftersales_service9_title',
  'aftersales_service9_text',
  'aftersales_service9_image',
  'aftersales_service9_link',
  'aftersales_service10_title',
  'aftersales_service10_text',
  'aftersales_service10_image',
  'aftersales_service10_link',
  'aftersales_warranty_title',
  'aftersales_warranty_text',
  'aftersales_support_title',
  'aftersales_support_text',
  'aftersales_booking_title',
  'aftersales_booking_text',
  'workshop_hours',
  'footer_note',
  // Support FAQ — 12 slots grouped by category (category names are free
  // text; categories appear on the page in first-use order).
  'aftersales_faq1_category',
  'aftersales_faq1_question',
  'aftersales_faq1_answer',
  'aftersales_faq2_category',
  'aftersales_faq2_question',
  'aftersales_faq2_answer',
  'aftersales_faq3_category',
  'aftersales_faq3_question',
  'aftersales_faq3_answer',
  'aftersales_faq4_category',
  'aftersales_faq4_question',
  'aftersales_faq4_answer',
  'aftersales_faq5_category',
  'aftersales_faq5_question',
  'aftersales_faq5_answer',
  'aftersales_faq6_category',
  'aftersales_faq6_question',
  'aftersales_faq6_answer',
  'aftersales_faq7_category',
  'aftersales_faq7_question',
  'aftersales_faq7_answer',
  'aftersales_faq8_category',
  'aftersales_faq8_question',
  'aftersales_faq8_answer',
  'aftersales_faq9_category',
  'aftersales_faq9_question',
  'aftersales_faq9_answer',
  'aftersales_faq10_category',
  'aftersales_faq10_question',
  'aftersales_faq10_answer',
  'aftersales_faq11_category',
  'aftersales_faq11_question',
  'aftersales_faq11_answer',
  'aftersales_faq12_category',
  'aftersales_faq12_question',
  'aftersales_faq12_answer',
] as const;
