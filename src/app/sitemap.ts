import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

/**
 * XML sitemap served at /sitemap.xml.
 *
 * The public website is a single-URL application shell — every view
 * (models, accessories, spare parts, test ride, about, contact, product
 * details) renders at "/" without changing the URL, so the site root is
 * the only indexable address. See SEO_IMPLEMENTATION_REPORT.txt for the
 * URL-routing follow-up that would make per-product URLs sitemap-eligible.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: `${SITE_URL}/`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1,
    },
  ];
}
