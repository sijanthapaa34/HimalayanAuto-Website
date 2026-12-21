import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/seo';
import { motorcycleEntitySlug, productEntitySlug, routeHref, slugify } from '@/lib/website-routes';
import {
  getPublishedMotorcycles,
  getPublishedProducts,
} from '@/lib/website-route-data';

export const dynamic = 'force-dynamic';

// Priority and change frequency guidance for Googlebot.
// These values are hints, not directives, but they help signal page importance.
const PRIORITY = {
  homepage: 1.0,
  core: 0.9,     // motorcycles, after-sales, test-ride
  catalog: 0.8,  // accessories, spare-parts, about, contact
  entity: 0.7,   // individual motorcycle/product detail pages
  category: 0.6, // category filter pages
} as const;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries = new Map<string, MetadataRoute.Sitemap[number]>();

  const add = (
    path: string,
    opts?: { changeFrequency?: MetadataRoute.Sitemap[number]['changeFrequency']; priority?: number },
  ) => {
    const url = absoluteUrl(path);
    entries.set(url, { url, ...opts });
  };

  // ── Core pages ──────────────────────────────────────────────────────────
  add('/', { changeFrequency: 'weekly', priority: PRIORITY.homepage });
  add('/motorcycles', { changeFrequency: 'weekly', priority: PRIORITY.core });
  add('/after-sales', { changeFrequency: 'monthly', priority: PRIORITY.core });
  add('/test-ride', { changeFrequency: 'monthly', priority: PRIORITY.core });
  add('/accessories', { changeFrequency: 'weekly', priority: PRIORITY.catalog });
  add('/spare-parts', { changeFrequency: 'weekly', priority: PRIORITY.catalog });
  add('/about', { changeFrequency: 'monthly', priority: PRIORITY.catalog });
  add('/contact', { changeFrequency: 'monthly', priority: PRIORITY.catalog });

  const [motorcycles, accessories, parts] = await Promise.all([
    getPublishedMotorcycles().catch(() => [] as Awaited<ReturnType<typeof getPublishedMotorcycles>>),
    getPublishedProducts('ACCESSORY').catch(() => [] as Awaited<ReturnType<typeof getPublishedProducts>>),
    getPublishedProducts('SPARE_PART').catch(() => [] as Awaited<ReturnType<typeof getPublishedProducts>>),
  ]);

  // ── Motorcycle detail pages ─────────────────────────────────────────────
  for (const motorcycle of motorcycles) {
    add(
      routeHref({
        page: 'motorcycle-detail',
        slug: motorcycle.slug,
        entitySlug: motorcycleEntitySlug(motorcycle.brand, motorcycle.model),
      }),
      { changeFrequency: 'weekly', priority: PRIORITY.entity },
    );
  }

  // ── Product detail pages and category pages ─────────────────────────────
  for (const [products, page] of [
    [accessories, 'accessories'],
    [parts, 'parts'],
  ] as const) {
    const categories = new Map<string, string>();
    for (const product of products) {
      add(
        routeHref({
          page: 'product-detail',
          slug: product.id,
          entitySlug: productEntitySlug(product.name),
          productType: product.itemType,
        }),
        { changeFrequency: 'weekly', priority: PRIORITY.entity },
      );
      if (product.categoryName) {
        const categorySlug = slugify(product.categoryName);
        if (categorySlug) categories.set(categorySlug, product.categoryName);
      }
    }

    for (const categorySlug of categories.keys()) {
      add(
        routeHref({
          page,
          category: categories.get(categorySlug),
        }),
        { changeFrequency: 'weekly', priority: PRIORITY.category },
      );
    }
  }

  // The public inventory DTOs expose no content-modification timestamps.
  // Do not substitute the API response time or request time for lastmod.
  return Array.from(entries.values());
}
