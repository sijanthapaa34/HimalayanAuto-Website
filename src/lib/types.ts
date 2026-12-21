// Shared frontend routing types. All DATA contracts live in
// `src/lib/backend/types.ts` (mirroring the Spring Boot DTOs).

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
  /** Stable backend ID used to request the detail record. */
  slug?: string;
  /** Readable URL segment derived from the backend entity name. */
  entitySlug?: string;
  /** Product type determines its canonical category URL. */
  productType?: 'ACCESSORY' | 'SPARE_PART';
  /** Model slug to preselect on the test-ride page (deprecated — prefer prefillUnitId). */
  prefillSlug?: string;
  /** Motorcycle UNIT id (stock record UUID) to preselect on the test-ride page. */
  prefillUnitId?: string;
  /** Category pre-filter: categorySlug for accessories/parts, categoryName when slug is unavailable. */
  category?: string;
  /** Product (spare part / accessory) id to prefill on the contact page inquiry form. */
  productId?: string;
}
