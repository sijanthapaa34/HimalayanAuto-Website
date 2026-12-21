// Central SEO configuration for the Himalayan Auto Nexus public website:
// canonical origin, per-view metadata copy and server-side Schema.org
// structured data builders.
//
// Staff-editable showroom facts come from backend settings; absent values are
// omitted from structured data rather than replaced with local guesses.

import { SHOWROOM } from './site-identity';
import { assetUrl } from './backend/client';
import type {
  PublicMotorcycleDetail,
  PublicProductDetail,
  PublicWebsiteHome,
} from './backend/types';
import type { WebsitePage } from './types';
import { motorcycleEntitySlug, productEntitySlug, routeHref } from './website-routes';

// ─── Canonical origin ──────────────────────────────────────────────────────

const RAW_SITE_URL = process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'https://www.himalayanauto.com';

/**
 * Canonical site origin (no trailing slash). Production deployments set
 * NEXT_PUBLIC_SITE_URL to the real public origin; the default reflects the
 * dealership's canonical domain. Canonicals, Open Graph URLs, sitemap.xml
 * and robots.txt are all resolved against this origin.
 */
export const SITE_URL = RAW_SITE_URL.replace(/\/+$/, '');

/** Absolute canonical URL for a site-relative path. */
export function absoluteUrl(path = '/'): string {
  if (path === '/') return SITE_URL;
  return new URL(path, `${SITE_URL}/`).toString();
}

/**
 * Client-side helper: sync the meta description element to the given copy.
 * Used by view components as the visitor navigates the application shell.
 */
export function setMetaDescription(content: string): void {
  let el = document.querySelector('meta[name="description"]');
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('name', 'description');
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function setPageMetadata({
  title,
  description,
  url,
  image,
  indexable = true,
}: {
  title: string;
  description: string;
  url: string;
  image?: string;
  indexable?: boolean;
}): void {
  document.title = title;
  setMetaDescription(description);

  const setMeta = (attribute: 'name' | 'property', key: string, value: string) => {
    let element = document.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
    if (!element) {
      element = document.createElement('meta');
      element.setAttribute(attribute, key);
      document.head.appendChild(element);
    }
    element.setAttribute('content', value);
  };

  const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]') ?? document.createElement('link');
  canonical.rel = 'canonical';
  canonical.href = url;
  if (!canonical.isConnected) document.head.appendChild(canonical);
  setMeta('property', 'og:title', title);
  setMeta('property', 'og:description', description);
  setMeta('property', 'og:url', url);
  setMeta('property', 'og:locale', 'en_NP');
  setMeta('name', 'twitter:title', title);
  setMeta('name', 'twitter:description', description);
  setMeta('name', 'robots', indexable ? 'index, follow' : 'noindex, follow');
  if (image) {
    setMeta('property', 'og:image', image);
    setMeta('name', 'twitter:image', image);
  }
}

// ─── Per-view metadata copy ────────────────────────────────────────────────

/**
 * Title/description copy for each public page. Route-specific metadata is
 * also generated on the server for direct requests and crawlers.
 *
 * Keyword strategy:
 *   - Each page targets a distinct primary search intent.
 *   - Local qualifiers (Pokhara, Nepal) are used once where natural.
 *   - CFMOTO brand name appears in every page title to reinforce dealership identity.
 *   - No keyword stuffing — descriptions read as natural marketing copy.
 */
export const PAGE_SEO: Record<WebsitePage, { title: string; description: string }> = {
  home: {
    title: 'Himalayan Auto Nexus — Authorized CFMOTO Showroom in Pokhara, Nepal',
    description:
      'Himalayan Auto Nexus is the authorized CFMOTO dealer at Buddha Chowk, Pokhara. Browse CFMOTO motorcycles, genuine spare parts and accessories, book a free test ride, or visit the showroom.',
  },
  motorcycles: {
    title: 'CFMOTO Motorcycles in Pokhara — Models & Prices | Himalayan Auto Nexus',
    description:
      'Explore the full CFMOTO motorcycle lineup at Himalayan Auto Nexus, Pokhara — street bikes, adventure bikes and sport bikes with current Nepal prices and availability.',
  },
  'motorcycle-detail': {
    title: 'CFMOTO Motorcycle for Sale in Pokhara — Himalayan Auto Nexus',
    description:
      'Full specifications, gallery and pricing for this CFMOTO motorcycle at Himalayan Auto Nexus, Pokhara, Nepal.',
  },
  accessories: {
    title: 'CFMOTO Motorcycle Accessories in Pokhara — Himalayan Auto Nexus',
    description:
      'Genuine CFMOTO motorcycle accessories in Pokhara — helmets, riding gear, protection and touring equipment with expert fitment from the Himalayan Auto Nexus showroom.',
  },
  parts: {
    title: 'CFMOTO Genuine Spare Parts in Pokhara — Himalayan Auto Nexus',
    description:
      'Genuine CFMOTO spare parts and components at Himalayan Auto Nexus, Pokhara — model-specific fitment, stocked on the shelf and fitted by factory-trained technicians.',
  },
  'product-detail': {
    title: 'Product Details — Himalayan Auto Nexus Pokhara',
    description:
      'Pricing, fitment and availability for this CFMOTO accessory or spare part at Himalayan Auto Nexus, Buddha Chowk, Pokhara.',
  },
  'after-sales': {
    title: 'CFMOTO Service Center Pokhara — Servicing, Repairs & After-Sales | Himalayan Auto Nexus',
    description:
      'Himalayan Auto Nexus is the CFMOTO service center in Pokhara — regular servicing, repairs, warranty claims, accident repair and genuine parts fitting by factory-trained technicians at Buddha Chowk.',
  },
  'owners-manual': {
    title: "CFMOTO Owner's Manuals — Himalayan Auto Nexus",
    description:
      "Browse CFMOTO motorcycle models for owner's manual information at Himalayan Auto Nexus, Pokhara.",
  },
  about: {
    title: 'About Himalayan Auto Nexus — Authorized CFMOTO Dealer in Pokhara',
    description:
      'Himalayan Auto Nexus is the authorized CFMOTO dealership at Buddha Chowk, Pokhara, serving riders across Gandaki Province with new motorcycle sales, genuine parts and after-sales service.',
  },
  'test-ride': {
    title: 'Book a CFMOTO Test Ride in Pokhara — Himalayan Auto Nexus',
    description:
      'Book a free CFMOTO test ride at Himalayan Auto Nexus, Buddha Chowk, Pokhara. Choose your model, pick a slot and ride with a showroom escort — we confirm every booking by phone.',
  },
  contact: {
    title: 'Contact Himalayan Auto Nexus — CFMOTO Showroom Pokhara',
    description:
      'Reach Himalayan Auto Nexus at Buddha Chowk, Pokhara: +977-61-540788. Send a message via the website or visit the showroom for motorcycle sales, parts and service inquiries.',
  },
};

// ─── Schema.org structured data (server-rendered JSON-LD) ──────────────────

/**
 * Dealership node. `AutoDealer` is the schema.org subtype for vehicle
 * dealerships (it extends LocalBusiness → Organization, so one node covers
 * all three without duplicate/conflicting entities).
 */
function dealershipNode(social?: {
  facebook?: string | null;
  instagram?: string | null;
  youtube?: string | null;
  tiktok?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  tagline?: string | null;
}) {
  const sameAs = [social?.facebook, social?.instagram, social?.youtube, social?.tiktok].filter(
    (v): v is string => typeof v === 'string' && v.trim() !== '',
  );

  // Use staff-configured phone/address when available; fall back to the
  // verified constants in site-identity so the node is always populated.
  const phone = social?.phone?.trim() || SHOWROOM.phone;
  const address = social?.address?.trim() || SHOWROOM.address;

  return {
    '@type': 'AutoDealer',
    '@id': absoluteUrl('/#dealership'),
    name: SHOWROOM.name,
    legalName: 'Himalayan Auto Nexus Pvt. Ltd.',
    // Description pulled from staff-configured tagline; falls back to a
    // factual summary that matches what the homepage visibly says.
    description: social?.tagline?.trim() || 'Authorized CFMOTO motorcycle dealer at Buddha Chowk, Pokhara — sales, genuine spare parts, accessories and after-sales service.',
    url: absoluteUrl('/'),
    telephone: phone,
    ...(social?.email ? { email: social.email } : {}),
    address: {
      '@type': 'PostalAddress',
      streetAddress: address,
      addressLocality: 'Pokhara',
      addressRegion: 'Gandaki Province',
      addressCountry: 'NP',
    },
    // The brand the dealership is authorised to sell.
    brand: {
      '@type': 'Brand',
      name: 'CFMOTO',
    },
    // knowsAbout helps Google understand what the dealership is relevant for.
    knowsAbout: [
      'CFMOTO motorcycles',
      'motorcycle sales Nepal',
      'motorcycle spare parts Pokhara',
      'motorcycle accessories Pokhara',
      'motorcycle servicing Pokhara',
    ],
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

function websiteNode() {
  return {
    '@type': 'WebSite',
    '@id': absoluteUrl('/#website'),
    url: absoluteUrl('/'),
    name: SHOWROOM.name,
    description: 'Official website of Himalayan Auto Nexus — authorized CFMOTO dealer in Pokhara, Nepal.',
    inLanguage: 'en',
    publisher: { '@id': absoluteUrl('/#dealership') },
    // Sitelinks Search Box potential action — allows Google to surface a
    // search input directly in SERPs for brand queries.
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${absoluteUrl('/motorcycles')}?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

/** First display image of a listing card, resolved to an absolute URL. */
function absoluteImageUrl(path: string | null | undefined): string | undefined {
  const resolved = assetUrl(path);
  return resolved ? absoluteUrl(resolved) : undefined;
}

function featuredMotorcycleItems(home: PublicWebsiteHome) {
  return home.featuredMotorcycles.slice(0, 12).map((m) => {
    const brandName = m.brand?.trim() || '';
    const model = m.model?.trim() || '';
    const name = [brandName, model].filter(Boolean).join(' ').trim();
    const image = absoluteImageUrl(m.images?.[0]);
    // Use lowest variant price (basePrice) for the offer
    const lowestPrice = m.basePrice;
    const offers =
      lowestPrice == null
        ? undefined
        : {
            '@type': 'Offer',
            price: lowestPrice,
            priceCurrency: 'NPR',
            seller: { '@id': absoluteUrl('/#dealership') },
            url: absoluteUrl(
              routeHref({
                page: 'motorcycle-detail',
                slug: m.id,
                entitySlug: motorcycleEntitySlug(m.brand, m.model),
              }),
            ),
          };
    return {
      '@type': 'Product',
      ...(name ? { name } : {}),
      ...(m.brand ? { brand: { '@type': 'Brand', name: m.brand } } : {}),
      ...(image ? { image } : {}),
      ...(m.description ? { description: m.description } : {}),
      url: absoluteUrl(
        routeHref({
          page: 'motorcycle-detail',
          slug: m.id,
          entitySlug: motorcycleEntitySlug(m.brand, m.model),
        }),
      ),
      ...(offers ? { offers } : {}),
    };
  });
}

function featuredProductItems(home: PublicWebsiteHome) {
  // Combine accessories and spare parts into one list for structured data
  const allFeatured = [
    ...(home.featuredAccessories ?? []),
    ...(home.featuredSpareparts ?? []),
  ].slice(0, 12);
  return allFeatured.map((p) => {
    const image = absoluteImageUrl(p.images?.[0]);
    const offers =
      p.price == null
        ? undefined
        : {
            '@type': 'Offer',
            price: p.price,
            priceCurrency: 'NPR',
            seller: { '@id': absoluteUrl('/#dealership') },
            availability: p.inStock
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
            url: absoluteUrl(
              routeHref({
                page: 'product-detail',
                slug: p.id,
                entitySlug: productEntitySlug(p.name),
                productType: p.itemType,
              }),
            ),
          };
    return {
      '@type': 'Product',
      name: p.name,
      ...(p.sku ? { sku: p.sku } : {}),
      ...(p.brand ? { brand: { '@type': 'Brand', name: p.brand } } : {}),
      ...(p.categoryName ? { category: p.categoryName } : {}),
      ...(image ? { image } : {}),
      ...(p.description ? { description: p.description } : {}),
      url: absoluteUrl(
        routeHref({
          page: 'product-detail',
          slug: p.id,
          entitySlug: productEntitySlug(p.name),
          productType: p.itemType,
        }),
      ),
      ...(offers ? { offers } : {}),
    };
  });
}

/**
 * Build the JSON-LD @graph rendered server-side on the homepage:
 * AutoDealer/Organization, WebSite, plus ItemLists of the featured
 * motorcycles and products actually displayed on the page. Returns null
 * only when there is nothing truthful to emit.
 */
export function buildHomeJsonLd(home: PublicWebsiteHome | null): Record<string, unknown> | null {
  const graph: Record<string, unknown>[] = [dealershipNode(home?.settings), websiteNode()];

  if (home && Array.isArray(home.featuredMotorcycles) && home.featuredMotorcycles.length > 0) {
    graph.push({
      '@type': 'ItemList',
      '@id': absoluteUrl('/#featured-motorcycles'),
      name: 'Featured CFMOTO motorcycles at Himalayan Auto Nexus',
      description: 'Staff-curated CFMOTO motorcycle listings currently available at the Himalayan Auto Nexus showroom in Pokhara.',
      itemListElement: featuredMotorcycleItems(home).map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        item,
      })),
    });
  }

  const hasProducts =
    home &&
    ((Array.isArray(home.featuredAccessories) && home.featuredAccessories.length > 0) ||
     (Array.isArray(home.featuredSpareparts) && home.featuredSpareparts.length > 0));

  if (hasProducts) {
    graph.push({
      '@type': 'ItemList',
      '@id': absoluteUrl('/#featured-products'),
      name: 'Featured CFMOTO accessories and spare parts',
      description: 'Genuine CFMOTO accessories and spare parts stocked at Himalayan Auto Nexus, Pokhara.',
      itemListElement: featuredProductItems(home!).map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        item,
      })),
    });
  }

  return { '@context': 'https://schema.org', '@graph': graph };
}

export function buildProductJsonLd(
  product: PublicProductDetail,
  canonicalUrl: string,
): Record<string, unknown> {
  const images = product.images.map(absoluteImageUrl).filter((image): image is string => Boolean(image));
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    ...(product.sku ? { sku: product.sku } : {}),
    ...(product.brand ? { brand: { '@type': 'Brand', name: product.brand } } : {}),
    ...(product.categoryName ? { category: product.categoryName } : {}),
    ...(product.description ? { description: product.description } : {}),
    ...(images.length ? { image: images } : {}),
    url: canonicalUrl,
    ...(product.price === null
      ? {}
      : {
          offers: {
            '@type': 'Offer',
            price: product.price,
            priceCurrency: 'NPR',
            seller: { '@id': absoluteUrl('/#dealership') },
            availability: product.inStock
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
            url: canonicalUrl,
          },
        }),
  };
}

export function buildMotorcycleJsonLd(
  motorcycle: PublicMotorcycleDetail,
  canonicalUrl: string,
): Record<string, unknown> {
  const images = [motorcycle.heroImage, ...motorcycle.images]
    .map(absoluteImageUrl)
    .filter((image): image is string => Boolean(image));
  const name = [motorcycle.brand, motorcycle.model]
    .filter(Boolean)
    .join(' ')
    .trim();
  // Use the lowest variant price for structured data
  const lowestPrice = motorcycle.variants.length > 0
    ? motorcycle.variants.reduce<number | null>((min, v) => {
        if (v.priceNpr == null) return min;
        return min === null ? v.priceNpr : Math.min(min, v.priceNpr);
      }, null)
    : null;
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: name || motorcycle.model || 'Motorcycle',
    ...(motorcycle.brand ? { brand: { '@type': 'Brand', name: motorcycle.brand } } : {}),
    ...(motorcycle.description || motorcycle.overview || motorcycle.tagline
      ? { description: motorcycle.description || motorcycle.overview || motorcycle.tagline }
      : {}),
    ...(images.length ? { image: images } : {}),
    url: canonicalUrl,
    ...(lowestPrice === null
      ? {}
      : {
          offers: {
            '@type': 'Offer',
            price: lowestPrice,
            priceCurrency: 'NPR',
            seller: { '@id': absoluteUrl('/#dealership') },
            url: canonicalUrl,
          },
        }),
  };
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; url: string }>,
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

/**
 * WebPage structured data for static pages (about, contact, after-sales, etc.).
 * Gives Google a typed node for pages that don't have Product or ItemList data.
 */
export function buildWebPageJsonLd({
  pageType,
  name,
  description,
  url,
  breadcrumbs,
}: {
  pageType: 'WebPage' | 'AboutPage' | 'ContactPage';
  name: string;
  description: string;
  url: string;
  breadcrumbs?: Array<{ name: string; url: string }>;
}): Record<string, unknown>[] {
  const nodes: Record<string, unknown>[] = [
    {
      '@context': 'https://schema.org',
      '@type': pageType,
      '@id': `${url}#webpage`,
      url,
      name,
      description,
      isPartOf: { '@id': absoluteUrl('/#website') },
      publisher: { '@id': absoluteUrl('/#dealership') },
      inLanguage: 'en',
    },
  ];
  if (breadcrumbs && breadcrumbs.length > 0) {
    nodes.push(buildBreadcrumbJsonLd(breadcrumbs));
  }
  return nodes;
}

/**
 * Service structured data for the after-sales page.
 * Describes the CFMOTO servicing and repair services offered at the showroom.
 */
export function buildAfterSalesJsonLd(canonicalUrl: string): Record<string, unknown>[] {
  const serviceTypes = [
    {
      name: 'CFMOTO Motorcycle Regular Servicing',
      description: 'Scheduled motorcycle maintenance — oil changes, chain lubrication, brake checks and tune-ups — keeping your CFMOTO warranty intact at Himalayan Auto Nexus, Pokhara.',
      serviceType: 'Vehicle Maintenance',
    },
    {
      name: 'CFMOTO Motorcycle Repair',
      description: 'Mechanical and electrical repairs carried out with genuine CFMOTO parts by factory-trained technicians at Himalayan Auto Nexus, Buddha Chowk, Pokhara.',
      serviceType: 'Vehicle Repair',
    },
    {
      name: 'CFMOTO Warranty Service',
      description: 'Manufacturer warranty claims handled directly at the Himalayan Auto Nexus CFMOTO service center, Pokhara.',
      serviceType: 'Warranty Repair',
    },
    {
      name: 'CFMOTO Accident Repair',
      description: 'Accident damage assessment and full restoration using genuine CFMOTO parts at Himalayan Auto Nexus, Pokhara.',
      serviceType: 'Accident Repair',
    },
    {
      name: 'CFMOTO Spare Parts Fitting',
      description: 'Genuine CFMOTO spare parts and accessories fitted by certified technicians at Himalayan Auto Nexus, Buddha Chowk, Pokhara.',
      serviceType: 'Parts Installation',
    },
  ];

  return serviceTypes.map((s) => ({
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: s.name,
    description: s.description,
    serviceType: s.serviceType,
    url: canonicalUrl,
    provider: { '@id': absoluteUrl('/#dealership') },
    areaServed: {
      '@type': 'City',
      name: 'Pokhara',
    },
    availableChannel: {
      '@type': 'ServiceChannel',
      serviceUrl: canonicalUrl,
      servicePhone: undefined,
      serviceSmsNumber: undefined,
      serviceLocation: {
        '@type': 'Place',
        name: 'Himalayan Auto Nexus',
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'Buddha Chowk',
          addressLocality: 'Pokhara',
          addressRegion: 'Gandaki Province',
          addressCountry: 'NP',
        },
      },
    },
  }));
}
