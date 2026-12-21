import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { AppProvider } from '@/components/providers/AppProvider';
import { WebsiteApp } from '@/components/website/WebsiteApp';
import { ApiError, assetUrl } from '@/lib/backend/client';
import type {
  PublicMotorcycleCard,
  PublicMotorcycleDetail,
  PublicProductCard,
  PublicProductDetail,
} from '@/lib/backend/types';
import { fetchHomeBundle } from '@/lib/backend/server';
import {
  absoluteUrl,
  buildAfterSalesJsonLd,
  buildBreadcrumbJsonLd,
  buildMotorcycleJsonLd,
  buildProductJsonLd,
  buildWebPageJsonLd,
  PAGE_SEO,
} from '@/lib/seo';
import { SHOWROOM } from '@/lib/site-identity';
import {
  motorcycleEntitySlug,
  parseWebsitePath,
  productEntitySlug,
  routeHref,
  slugify,
} from '@/lib/website-routes';
import type { WebsiteRoute } from '@/lib/types';
import {
  getPublicMotorcycle,
  getPublicProduct,
  getPublishedMotorcycles,
  getPublishedProducts,
} from '@/lib/website-route-data';
import { getPublicMotorcycleBySlug } from '@/lib/website-route-data';

export const dynamic = 'force-dynamic';

type RouteParams = Promise<{ segments: string[] }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function buildSearch(searchParams: Record<string, string | string[] | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (typeof value === 'string') search.set(key, value);
    else if (Array.isArray(value)) value.forEach((entry) => search.append(key, entry));
  }
  const value = search.toString();
  return value ? `?${value}` : '';
}

function parseRoute(segments: string[], searchParams: Record<string, string | string[] | undefined>) {
  const pathname = `/${segments.map((segment) => encodeURIComponent(segment)).join('/')}`;
  return parseWebsitePath(pathname, buildSearch(searchParams));
}

function canonicalPath(route: WebsiteRoute): string {
  return routeHref(route).split('?')[0];
}

function descriptionText(value: string): string {
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (normalized.length <= 160) return normalized;
  const cutoff = normalized.lastIndexOf(' ', 157);
  return `${normalized.slice(0, cutoff > 100 ? cutoff : 157).trimEnd()}…`;
}

function staticMetadata(route: WebsiteRoute, categoryName?: string): Metadata {
  const base = PAGE_SEO[route.page];
  const title = categoryName
    ? `${categoryName} ${route.page === 'parts' ? 'Spare Parts' : 'Motorcycle Accessories'} in Pokhara — ${SHOWROOM.name}`
    : base.title;
  const description = categoryName
    ? `Browse ${categoryName.toLowerCase()} ${route.page === 'parts' ? 'spare parts' : 'motorcycle accessories'} available from ${SHOWROOM.name} in Pokhara, Nepal.`
    : base.description;
  const url = absoluteUrl(canonicalPath(route));
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    ...(route.page === 'owners-manual' ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      type: 'website',
      title,
      description,
      url,
      siteName: SHOWROOM.name,
      locale: 'en_NP',
      images: [absoluteUrl('/images/og-cover.jpg')],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [absoluteUrl('/images/og-cover.jpg')],
    },
  };
}

async function loadMotorcycle(id: string): Promise<PublicMotorcycleDetail | null | undefined> {
  try {
    return await getPublicMotorcycle(id);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    console.error(`Unable to load public motorcycle ${id} for SEO routing.`, error);
    return undefined;
  }
}

async function loadProduct(id: string): Promise<PublicProductDetail | null | undefined> {
  try {
    return await getPublicProduct(id);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    console.error(`Unable to load public product ${id} for SEO routing.`, error);
    return undefined;
  }
}

async function loadMotorcycles(): Promise<PublicMotorcycleCard[] | null> {
  try {
    return await getPublishedMotorcycles();
  } catch (error) {
    console.error('Unable to load published motorcycles for SEO routing.', error);
    return null;
  }
}

async function loadProducts(type: 'ACCESSORY' | 'SPARE_PART'): Promise<PublicProductCard[] | null> {
  try {
    return await getPublishedProducts(type);
  } catch (error) {
    console.error(`Unable to load published ${type.toLowerCase()}s for SEO routing.`, error);
    return null;
  }
}

async function metadataFor(route: WebsiteRoute): Promise<Metadata> {
  if (route.page === 'motorcycle-detail' && route.slug) {
    const motorcycle = await getPublicMotorcycleBySlug(route.slug);
    if (motorcycle === null) notFound();
    if (!motorcycle) {
      return { ...staticMetadata(route), robots: { index: false, follow: true } };
    }
    const name = [motorcycle.brand, motorcycle.model].filter(Boolean).join(' ');
    const title = `${name || 'Motorcycle'} for Sale in Pokhara — ${SHOWROOM.name}`;
    const description = descriptionText(
      motorcycle.description ||
        motorcycle.overview ||
        motorcycle.tagline ||
        `${name || 'CFMoto motorcycle'} specifications, availability and pricing from ${SHOWROOM.name} in Pokhara, Nepal.`,
    );
    const url = absoluteUrl(
      routeHref({
        page: 'motorcycle-detail',
        slug: motorcycle.slug,
        entitySlug: motorcycleEntitySlug(motorcycle.brand, motorcycle.model),
      }),
    );
    // Resolve image to an absolute public URL — backend asset paths need the
    // API base stripped so OG scrapers don't receive localhost:8080 addresses.
    const heroRaw = motorcycle.heroImage || motorcycle.images[0];
    const heroImage = heroRaw
      ? absoluteUrl(assetUrl(heroRaw) ?? heroRaw)
      : absoluteUrl('/images/og-cover.jpg');
    return {
      title: { absolute: title },
      description,
      alternates: { canonical: url },
      openGraph: {
        type: 'website',
        title,
        description,
        url,
        siteName: SHOWROOM.name,
        locale: 'en_NP',
        images: [{ url: heroImage, alt: `${name || 'CFMOTO motorcycle'} at Himalayan Auto Nexus, Pokhara` }],
      },
      twitter: { card: 'summary_large_image', title, description, images: [heroImage] },
    };
  }

  if (route.page === 'product-detail' && route.slug) {
    const product = await loadProduct(route.slug);
    if (product === null) notFound();
    if (!product) {
      return { ...staticMetadata(route), robots: { index: false, follow: true } };
    }
    const type = product.itemType;
    const canonicalRoute: WebsiteRoute = {
      page: 'product-detail',
      slug: product.id,
      entitySlug: productEntitySlug(product.name),
      productType: type,
    };
    const title = `${product.name} — ${type === 'ACCESSORY' ? 'Motorcycle Accessory' : 'Spare Part'} in Pokhara — ${SHOWROOM.name}`;
    const description = descriptionText(
      product.description ||
        `${product.name} ${type === 'ACCESSORY' ? 'motorcycle accessory' : 'spare part'} from ${SHOWROOM.name}, Pokhara, Nepal.`,
    );
    const url = absoluteUrl(routeHref(canonicalRoute));
    const image = product.images[0];
    return {
      title: { absolute: title },
      description,
      alternates: { canonical: url },
      openGraph: {
        type: 'website',
        title,
        description,
        url,
        siteName: SHOWROOM.name,
        images: image ? [absoluteUrl(assetUrl(image) ?? image)] : undefined,
      },
      twitter: { card: 'summary_large_image', title, description },
    };
  }

  if (route.category && (route.page === 'accessories' || route.page === 'parts')) {
    const items = await loadProducts(route.page === 'parts' ? 'SPARE_PART' : 'ACCESSORY');
    const categoryName = items?.find((item) => item.categoryName && slugify(item.categoryName) === route.category)?.categoryName;
    if (items) {
      if (!categoryName) notFound();
      return staticMetadata(route, categoryName);
    }
    return { ...staticMetadata(route), robots: { index: false, follow: true } };
  }

  return staticMetadata(route);
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: RouteParams;
  searchParams: SearchParams;
}): Promise<Metadata> {
  const [{ segments }, query] = await Promise.all([params, searchParams]);
  const route = parseRoute(segments, query);
  if (!route) return {};
  return metadataFor(route);
}

export default async function RoutedWebsitePage({
  params,
  searchParams,
}: {
  params: RouteParams;
  searchParams: SearchParams;
}) {
  const [{ segments }, query] = await Promise.all([params, searchParams]);
  const route = parseRoute(segments, query);
  if (!route) notFound();

  const homePromise = fetchHomeBundle();
  let motorcycles: PublicMotorcycleCard[] | null = null;
  let products: PublicProductCard[] | null = null;
  let motorcycle: PublicMotorcycleDetail | null | undefined = null;
  let product: PublicProductDetail | null | undefined = null;
  // let cmsPage: CmsPageResponse | null = null;

  if (route.page === 'motorcycles') {
    motorcycles = await loadMotorcycles();
  } else if (route.page === 'accessories' || route.page === 'parts') {
    products = await loadProducts(route.page === 'parts' ? 'SPARE_PART' : 'ACCESSORY');
    if (route.category && products) {
      const category = products.find(
        (item) => item.categoryName && slugify(item.categoryName) === route.category,
      )?.categoryName;
      if (!category) notFound();
    }
  } else if (route.page === 'motorcycle-detail' && route.slug) {
    [motorcycle, motorcycles] = await Promise.all([
      getPublicMotorcycleBySlug(route.slug),
      loadMotorcycles(),
    ]);
    if (motorcycle === null) notFound();
    if (motorcycle) {
      const canonicalRoute: WebsiteRoute = {
        page: 'motorcycle-detail',
        slug: motorcycle.slug,
        entitySlug: motorcycleEntitySlug(motorcycle.brand, motorcycle.model),
      };
      if (routeHref(canonicalRoute) !== `/${segments.map(encodeURIComponent).join('/')}`) {
        permanentRedirect(routeHref(canonicalRoute));
      }
    }
  } else if (route.page === 'product-detail' && route.slug) {
    product = await loadProduct(route.slug);
    if (product === null) notFound();
    if (product) {
      const canonicalRoute: WebsiteRoute = {
        page: 'product-detail',
        slug: product.id,
        entitySlug: productEntitySlug(product.name),
        productType: product.itemType,
      };
      if (routeHref(canonicalRoute) !== `/${segments.map(encodeURIComponent).join('/')}`) {
        permanentRedirect(routeHref(canonicalRoute));
      }
    }
  } 
  const home = await homePromise;
  const canonical = absoluteUrl(canonicalPath(route));

  // ── Breadcrumb JSON-LD ──────────────────────────────────────────────────
  // Motorcycle and product detail breadcrumbs use live data (brand/model/name).
  // Static pages get a simple two-level trail: Home → Page name.
  const staticPageLabel: Partial<Record<WebsiteRoute['page'], string>> = {
    motorcycles: 'Motorcycles',
    accessories: 'Accessories',
    parts: 'Spare Parts',
    'after-sales': 'After Sales',
    'test-ride': 'Book a Test Ride',
    about: 'About',
    contact: 'Contact',
    'owners-manual': "Owner's Manuals",
  };

  const breadcrumbs: Record<string, unknown> | null =
    route.page === 'motorcycle-detail' && motorcycle
      ? buildBreadcrumbJsonLd([
          { name: SHOWROOM.name, url: absoluteUrl('/') },
          { name: 'Motorcycles', url: absoluteUrl('/motorcycles') },
          { name: [motorcycle.brand, motorcycle.model].filter(Boolean).join(' ') || 'Motorcycle', url: canonical },
        ])
      : route.page === 'product-detail' && product
        ? buildBreadcrumbJsonLd([
            { name: SHOWROOM.name, url: absoluteUrl('/') },
            {
              name: product.itemType === 'ACCESSORY' ? 'Accessories' : 'Spare Parts',
              url: absoluteUrl(product.itemType === 'ACCESSORY' ? '/accessories' : '/spare-parts'),
            },
            { name: product.name, url: canonical },
          ])
        : staticPageLabel[route.page]
          ? buildBreadcrumbJsonLd([
              { name: SHOWROOM.name, url: absoluteUrl('/') },
              { name: staticPageLabel[route.page]!, url: canonical },
            ])
          : null;

  // ── Entity JSON-LD (Product / Service / WebPage) ────────────────────────
  const productJsonLd: Record<string, unknown> | null = motorcycle
    ? buildMotorcycleJsonLd(motorcycle, canonical)
    : product
      ? buildProductJsonLd(product, canonical)
      : null;

  // Service schema for the after-sales page (array of Service nodes).
  const afterSalesJsonLd: Record<string, unknown>[] | null =
    route.page === 'after-sales' ? buildAfterSalesJsonLd(canonical) : null;

  // WebPage schema for About and Contact pages.
  const webPageJsonLd: Record<string, unknown>[] | null =
  route.page === 'about'
    ? buildWebPageJsonLd({
        pageType: 'AboutPage',
        name: PAGE_SEO.about.title,
        description: PAGE_SEO.about.description,
        url: canonical,
      })
    : route.page === 'contact'
      ? buildWebPageJsonLd({
          pageType: 'ContactPage',
          name: PAGE_SEO.contact.title,
          description: PAGE_SEO.contact.description,
          url: canonical,
        })
      : null;

  const serializeJsonLd = (data: unknown) =>
    JSON.stringify(data).replace(/</g, '\\u003c');

  return (
    <>
      {productJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(productJsonLd) }}
        />
      ) : null}
      {afterSalesJsonLd
        ? afterSalesJsonLd.map((node, i) => (
            <script
              key={`svc-${i}`}
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: serializeJsonLd(node) }}
            />
          ))
        : null}
      {webPageJsonLd
        ? webPageJsonLd.map((node, i) => (
            <script
              key={`wp-${i}`}
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: serializeJsonLd(node) }}
            />
          ))
        : null}
      {breadcrumbs ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbs) }}
        />
      ) : null}
      <AppProvider initialRoute={route}>
        <WebsiteApp
          initialHome={home}
          initialRoute={route}
          initialMotorcycles={motorcycles}
          initialProducts={products}
          initialMotorcycleDetail={motorcycle ?? null}
          initialProductDetail={product ?? null}
        />
      </AppProvider>
    </>
  );
}
