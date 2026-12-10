// Central SEO configuration for the Himalayan Auto Nexus public website:
// canonical origin, per-view metadata copy and server-side Schema.org
// structured data builders.
//
// Business facts come exclusively from src/lib/site-identity.ts (static,
// verified showroom facts) and from staff-published backend settings at
// request time. Nothing here is invented — optional fields are omitted
// when the underlying data is unavailable.

import { SHOWROOM } from './site-identity';
import { assetUrl } from './backend/client';
import type { PublicWebsiteHome } from './backend/types';
import type { WebsitePage } from './types';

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
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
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

// ─── Per-view metadata copy ────────────────────────────────────────────────

/**
 * Title/description copy for every client-side view. The root layout
 * server-renders the home entry; WebsiteApp syncs the rest client-side as
 * the visitor navigates (the site is a single-URL application shell, see
 * SEO_IMPLEMENTATION_REPORT.txt).
 */
export const PAGE_SEO: Record<WebsitePage, { title: string; description: string }> = {
  home: {
    title: 'Himalayan Auto Nexus — Authorized CFMoto Showroom in Pokhara, Nepal',
    description:
      'Himalayan Auto Nexus is the authorized CFMoto showroom at Buddha Chowk-10, Pokhara. Explore new motorcycles, genuine accessories and spare parts, book a test ride, or contact our team.',
  },
  motorcycles: {
    title: 'CFMoto Motorcycle Models — Himalayan Auto Nexus Pokhara',
    description:
      'Browse the CFMoto motorcycle lineup available at Himalayan Auto Nexus, Pokhara — street, adventure and sport models with current pricing and availability.',
  },
  'motorcycle-detail': {
    title: 'CFMoto Motorcycle Details — Himalayan Auto Nexus',
    description:
      'Full specification, gallery and pricing for this CFMoto motorcycle available at Himalayan Auto Nexus, Pokhara.',
  },
  accessories: {
    title: 'Genuine Motorcycle Accessories — Himalayan Auto Nexus Pokhara',
    description:
      'Genuine CFMoto and quality third-party motorcycle accessories in Pokhara — helmets, riding gear, protection and touring equipment with fitment guidance.',
  },
  parts: {
    title: 'Genuine Motorcycle Spare Parts — Himalayan Auto Nexus Pokhara',
    description:
      'Genuine motorcycle spare parts in Pokhara, Nepal — CFMoto-approved components with model fitment, backed by the Himalayan Auto Nexus service centre.',
  },
  'product-detail': {
    title: 'Product Details — Himalayan Auto Nexus',
    description:
      'Pricing, fitment and availability details for this accessory or spare part at Himalayan Auto Nexus, Pokhara.',
  },
  'after-sales': {
    title: 'Motorcycle Servicing & After-Sales Support — Himalayan Auto Nexus Pokhara',
    description:
      'CFMoto servicing, warranty support and maintenance packages at the Himalayan Auto Nexus service centre in Pokhara — genuine parts, trained technicians.',
  },
  'owners-manual': {
    title: "CFMoto Owner's Manuals — Himalayan Auto Nexus",
    description:
      "Download official CFMoto owner's manuals and documents for your motorcycle, provided by Himalayan Auto Nexus, Pokhara.",
  },
  about: {
    title: 'About Himalayan Auto Nexus — CFMoto Dealership in Pokhara',
    description:
      'Meet Himalayan Auto Nexus — the authorized CFMoto dealership at Buddha Chowk, Pokhara, serving riders across Gandaki Province with sales, service and genuine parts.',
  },
  'test-ride': {
    title: 'Book a CFMoto Test Ride in Pokhara — Himalayan Auto Nexus',
    description:
      'Book a free test ride on a CFMoto motorcycle at Himalayan Auto Nexus, Buddha Chowk-10, Pokhara. Choose your model and pick a time — our team will confirm.',
  },
  contact: {
    title: 'Contact Himalayan Auto Nexus — CFMoto Showroom Pokhara',
    description:
      'Visit or contact Himalayan Auto Nexus — authorized CFMoto showroom at Buddha Chowk-10, Pokhara. Phone, email, opening hours and enquiry form.',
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
}) {
  const sameAs = [social?.facebook, social?.instagram, social?.youtube, social?.tiktok].filter(
    (v): v is string => typeof v === 'string' && v.trim() !== '',
  );

  return {
    '@type': ['AutoDealer', 'LocalBusiness', 'Organization'],
    '@id': absoluteUrl('/#dealership'),
    name: SHOWROOM.name,
    description: `${SHOWROOM.tagline} in Pokhara, serving riders across Gandaki Province, Nepal.`,
    url: absoluteUrl('/'),
    telephone: SHOWROOM.phone,
    email: SHOWROOM.email,
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Buddha Chowk-10',
      addressLocality: 'Pokhara',
      addressRegion: 'Gandaki Province',
      addressCountry: 'NP',
    },
    areaServed: [
      { '@type': 'City', name: 'Pokhara' },
      { '@type': 'AdministrativeArea', name: 'Gandaki Province' },
    ],
    // Verified hours: Sun–Fri 10:00–18:00, Saturday closed.
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
        opens: '10:00',
        closes: '18:00',
      },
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
    inLanguage: 'en',
    publisher: { '@id': absoluteUrl('/#dealership') },
  };
}

/** First display image of a listing card, resolved to an absolute URL. */
function absoluteImageUrl(path: string | null | undefined): string | undefined {
  const resolved = assetUrl(path);
  return resolved ? absoluteUrl(resolved) : undefined;
}

function featuredMotorcycleItems(home: PublicWebsiteHome) {
  return home.featuredMotorcycles.slice(0, 12).map((m) => {
    // Mirror the visible card: brand + model as the product name. The
    // variant is appended only when it adds information beyond the model
    // (e.g. "Standard" kept, "450NK Standard" on a 450NK dropped).
    const brandName = m.brand?.trim() || '';
    const model = m.model?.trim() || '';
    const variant = m.variant?.trim() || '';
    const dedupedVariant =
      variant && model && variant.toLowerCase().startsWith(model.toLowerCase()) ? '' : variant;
    const name = [brandName, model, dedupedVariant].filter(Boolean).join(' ').trim();
    const image = absoluteImageUrl(m.images?.[0]);
    const offers =
      m.price == null
        ? undefined
        : {
            '@type': 'Offer',
            price: m.price,
            priceCurrency: 'NPR',
            itemCondition: 'https://schema.org/NewCondition',
            // Availability is only asserted when the listing is actually
            // available; RESERVED listings omit it rather than guess.
            ...(m.availability === 'AVAILABLE' ? { availability: 'https://schema.org/InStock' } : {}),
            url: absoluteUrl('/'),
          };
    return {
      '@type': 'Product',
      ...(name ? { name } : {}),
      ...(image ? { image } : {}),
      ...(m.description ? { description: m.description } : {}),
      ...(offers ? { offers } : {}),
    };
  });
}

function featuredProductItems(home: PublicWebsiteHome) {
  return home.featuredProducts.slice(0, 12).map((p) => {
    const image = absoluteImageUrl(p.images?.[0]);
    const offers =
      p.price == null
        ? undefined
        : {
            '@type': 'Offer',
            price: p.price,
            priceCurrency: 'NPR',
            // inStock is staff-managed inventory truth.
            availability: p.inStock
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
            url: absoluteUrl('/'),
          };
    return {
      '@type': 'Product',
      name: p.name,
      ...(p.sku ? { sku: p.sku } : {}),
      ...(p.brand ? { brand: { '@type': 'Brand', name: p.brand } } : {}),
      ...(p.categoryName ? { category: p.categoryName } : {}),
      ...(image ? { image } : {}),
      ...(p.description ? { description: p.description } : {}),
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
      name: 'Featured CFMoto motorcycles',
      itemListElement: featuredMotorcycleItems(home).map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        item,
      })),
    });
  }

  if (home && Array.isArray(home.featuredProducts) && home.featuredProducts.length > 0) {
    graph.push({
      '@type': 'ItemList',
      '@id': absoluteUrl('/#featured-products'),
      name: 'Featured accessories and spare parts',
      itemListElement: featuredProductItems(home).map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        item,
      })),
    });
  }

  return { '@context': 'https://schema.org', '@graph': graph };
}
