// Shared frontend routing types. All DATA contracts live in
// `src/lib/backend/types.ts` (mirroring the Spring Boot DTOs).

// ─── Website client-side routes (single-page app) ─────────────────────

export type WebsitePage =
  | 'home'
  | 'motorcycles'
  | 'motorcycle-detail'
  | 'accessories'
  | 'parts'
  | 'after-sales'
  | 'owners-manual'
  | 'about'
  | 'test-ride'
  | 'contact';

export interface WebsiteRoute {
  page: WebsitePage;
  /** Motorcycle model slug for the model detail page. */
  slug?: string;
  /** Model slug to preselect on the test-ride page (deprecated — prefer prefillUnitId). */
  prefillSlug?: string;
  /** Motorcycle UNIT id (stock record UUID) to preselect on the test-ride page. */
  prefillUnitId?: string;
  /** Category pre-filter: model category for 'motorcycles', categorySlug for accessories/parts. */
  category?: string;
}
