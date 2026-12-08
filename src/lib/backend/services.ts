/**
 * Typed service layer for the HimalayanAuto Spring Boot backend —
 * PUBLIC WEBSITE surface only.
 *
 * The public website is a presentation layer: it reads staff-published
 * content through /api/public/website/** and submits customer inquiries /
 * test ride requests. It NEVER touches staff management endpoints — that
 * is the existing staff management application's job.
 *
 * Paths, methods, params and payloads mirror the controllers exactly
 * (see /home/z/HimalayanAuto/.../controller/PublicApiController.java).
 */

import { backendGet, backendPost } from './client';
import type {
  InquiryResponse,
  PublicInquiryRequest,
  PublicInventoryItem,
  PublicModelDetail,
  PublicMotorcycle,
  PublicMotorcycleCard,
  PublicMotorcycleDetail,
  PublicProductCard,
  PublicProductDetail,
  PublicTestRideRequest,
  PublicWebsiteHome,
  TestRideResponse,
} from './types';

// ─── Legacy public catalog endpoints (pre-website-module) ─────────────────
export const publicService = {
  motorcycles: () => backendGet<PublicMotorcycle[]>('/api/public/motorcycles', undefined),
  modelDetail: (slug: string) => backendGet<PublicModelDetail>(`/api/public/motorcycles/${slug}`),
  inventory: (type?: string) => backendGet<PublicInventoryItem[]>('/api/public/inventory', { type }),
  accessories: () => backendGet<PublicInventoryItem[]>('/api/public/accessories'),
  spares: () => backendGet<PublicInventoryItem[]>('/api/public/spares'),
  createInquiry: (body: PublicInquiryRequest) => backendPost<InquiryResponse>('/api/public/inquiries', body, undefined),
  createTestRide: (body: PublicTestRideRequest) => backendPost<TestRideResponse>('/api/public/test-rides', body, undefined),
};

// ─── Staff-managed website content (public reads) ──────────────────────────
export const websiteService = {
  /** Homepage bundle: settings + banners + featured motorcycles/products + HOME sections. */
  home: () => backendGet<PublicWebsiteHome>('/api/public/website/home'),

  /** All published, sellable motorcycle listings (staff-curated cards). */
  motorcycles: () => backendGet<PublicMotorcycleCard[]>('/api/public/website/motorcycles'),

  /** One published listing's full detail-page content. */
  motorcycleDetail: (id: string) => backendGet<PublicMotorcycleDetail>(`/api/public/website/motorcycles/${id}`),

  /** Visible products; type: SPARE_PART | ACCESSORY (optional). */
  products: (type?: 'SPARE_PART' | 'ACCESSORY') =>
    backendGet<PublicProductCard[]>('/api/public/website/products', { type }),

  /** One visible product's detail. */
  productDetail: (id: string) => backendGet<PublicProductDetail>(`/api/public/website/products/${id}`),

  /**
   * Scored related products for one product (accessories ↔ accessories,
   * spare parts ↔ spare parts). The backend ranks by fitment-model overlap,
   * category / subcategory affinity and brand, never returns the product
   * itself or known-incompatible items, and drops zero-relevance candidates
   * — an empty array simply means "hide the section".
   */
  relatedProducts: (id: string, limit = 8) =>
    backendGet<PublicProductCard[]>(`/api/public/website/products/${id}/related`, { limit }),
};

// Re-export types used by components.
export type {
  InquiryResponse, PublicInquiryRequest, PublicInventoryItem, PublicModelDetail, PublicMotorcycle,
  PublicMotorcycleCard, PublicMotorcycleDetail, PublicProductCard, PublicProductDetail,
  PublicTestRideRequest, PublicWebsiteHome, TestRideResponse,
  PublicBanner, PublicSection, PublicWebsiteSettings,
  WebsiteSpecRow, WebsiteFeatureItem, WebsiteColorOption, WebsiteGroupedSpecRow,
} from './types';
