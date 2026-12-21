/**
 * Typed service layer for the HimalayanAuto Spring Boot backend —
 * PUBLIC WEBSITE surface only.
 *
 * The public website is a presentation layer: it reads staff-published
 * content through /api/public/website/** and submits customer inquiries /
 * test ride requests. It NEVER touches staff management endpoints — that
 * is the existing staff management application's job.
 *
 * Paths, methods, params and payloads mirror the Spring Boot public API.
 */

import { backendGet, backendPost } from './client';
import type {
  InquiryResponse,
  PublicInquiryRequest,
  PublicMotorcycleCard,
  PublicMotorcycleDetail,
  PublicProductCard,
  PublicProductDetail,
  PublicTestRideRequest,
  PublicWebsiteHome,
  TestRideResponse,
} from './types';

// ─── Public inquiry and CMS endpoints ─────────────────────────────────────
export const publicService = {
  createInquiry: (body: PublicInquiryRequest) => backendPost<InquiryResponse>('/api/public/inquiries', body, undefined),
  createTestRide: (body: PublicTestRideRequest) => backendPost<TestRideResponse>('/api/public/test-rides', body, undefined),
  // cmsPage: (slug: string, headers?: Record<string, string>) =>
  //   backendGet<CmsPageResponse>(`/api/public/pages/${encodeURIComponent(slug)}`, undefined, headers),
};

// ─── Staff-managed website content (public reads) ──────────────────────────
export const websiteService = {
  /** Homepage bundle: settings + banners + featured motorcycles/products + HOME sections. */
  home: (headers?: Record<string, string>) =>
    backendGet<PublicWebsiteHome>('/api/public/website/home', undefined, headers),

  /** All published, sellable motorcycle listings (staff-curated cards). */
  motorcycles: (headers?: Record<string, string>) =>
    backendGet<PublicMotorcycleCard[]>('/api/public/website/motorcycles', undefined, headers),

  /** One published listing's full detail-page content. */
  motorcycleDetail: (slug: string, headers?: Record<string, string>) =>
    backendGet<PublicMotorcycleDetail>(`/api/public/website/motorcycles/${slug}`, undefined, headers),

  /** Visible products; type: SPARE_PART | ACCESSORY (optional). */
  products: (type?: 'SPARE_PART' | 'ACCESSORY', headers?: Record<string, string>) =>
    backendGet<PublicProductCard[]>('/api/public/website/products', { type }, headers),

  /** One visible product's detail. */
  productDetail: (id: string, headers?: Record<string, string>) =>
    backendGet<PublicProductDetail>(`/api/public/website/products/${id}`, undefined, headers),

  /**
   * Scored related products for one product (accessories ↔ accessories,
   * spare parts ↔ spare parts). The backend ranks by fitment-model overlap,
   * category / subcategory affinity and brand, never returns the product
   * itself or known-incompatible items, and drops zero-relevance candidates
   * — an empty array simply means "hide the section".
   */
  relatedProducts: (id: string, limit = 8, headers?: Record<string, string>) =>
    backendGet<PublicProductCard[]>(`/api/public/website/products/${id}/related`, { limit }, headers),
};

// Re-export types used by components.
export type {
  InquiryResponse, PublicInquiryRequest,
  PublicMotorcycleCard, PublicMotorcycleDetail,
  PublicVariantSummary, PublicVariantDetail, PublicSpecRow,
  PublicProductCard, PublicProductDetail,
  PublicTestRideRequest, PublicWebsiteHome, TestRideResponse,
  // CmsPageResponse,
  PublicBanner, PublicSection, PublicWebsiteSettings,
  WebsiteSpecRow, WebsiteFeatureItem, WebsiteColorOption, WebsiteGroupedSpecRow,
} from './types';
