import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

/**
 * robots.txt served at /robots.txt. The public application shell is fully
 * crawlable; internal API surfaces (the /bapi backend proxy and the health
 * endpoint) are disallowed and additionally receive a noindex X-Robots-Tag
 * header (see next.config.ts).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/bapi/'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
