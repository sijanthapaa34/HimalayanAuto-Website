import type { WebsiteRoute } from './types';

export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function motorcycleEntitySlug(brand: string | null, model: string | null): string {
  return slugify([brand, model].filter(Boolean).join(' ')) || 'motorcycle';
}

export function productEntitySlug(name: string): string {
  return slugify(name) || 'product';
}

export function routeHref(route: WebsiteRoute): string {
  switch (route.page) {
    case 'home':
      return '/';
    case 'motorcycles':
      return '/motorcycles';
    case 'motorcycle-detail':
      return route.slug
        ? `/motorcycles/${encodeURIComponent(route.slug)}`
        : '/motorcycles';
    case 'accessories':
      return route.category
        ? `/accessories/category/${encodeURIComponent(slugify(route.category))}`
        : '/accessories';
    case 'parts':
      return route.category
        ? `/spare-parts/category/${encodeURIComponent(slugify(route.category))}`
        : '/spare-parts';
    case 'product-detail':
      if (!route.slug) return route.productType === 'SPARE_PART' ? '/spare-parts' : '/accessories';
      return `/${route.productType === 'SPARE_PART' ? 'spare-parts' : 'accessories'}/${encodeURIComponent(route.entitySlug || 'product')}/${encodeURIComponent(route.slug)}`;
    case 'after-sales':
      return '/after-sales';
    case 'owners-manual':
      return '/owners-manuals';
    case 'about':
      return '/about';
    case 'test-ride': {
      const query = new URLSearchParams();
      if (route.prefillUnitId) query.set('unitId', route.prefillUnitId);
      return `/test-ride${query.size ? `?${query}` : ''}`;
    }
    case 'contact': {
      const query = new URLSearchParams();
      if (route.productId) query.set('productId', route.productId);
      return `/contact${query.size ? `?${query}` : ''}`;
    }
  }
}

export function parseWebsitePath(pathname: string, search = ''): WebsiteRoute | null {
  const rawSegments = pathname.split('/').filter(Boolean);
  let segments: string[];
  try {
    segments = rawSegments.map(decodeURIComponent);
  } catch {
    return null;
  }
  const query = new URLSearchParams(search);
  const [first, second, third] = segments;

  if (segments.length === 0) return { page: 'home' };
  if (first === 'motorcycles' && segments.length === 1) return { page: 'motorcycles' };
 if (first === 'motorcycles' && second && segments.length === 2) {
    return { page: 'motorcycle-detail', slug: second };
  }
  if (first === 'accessories' && segments.length === 1) return { page: 'accessories' };
  if (first === 'spare-parts' && segments.length === 1) return { page: 'parts' };
  if ((first === 'accessories' || first === 'spare-parts') && second === 'category' && third && segments.length === 3) {
    return { page: first === 'accessories' ? 'accessories' : 'parts', category: third };
  }
  if ((first === 'accessories' || first === 'spare-parts') && second && third && segments.length === 3) {
    return {
      page: 'product-detail',
      productType: first === 'accessories' ? 'ACCESSORY' : 'SPARE_PART',
      entitySlug: second,
      slug: third,
    };
  }
  if (segments.length === 1 && first === 'after-sales') return { page: 'after-sales' };
  if (segments.length === 1 && first === 'owners-manuals') return { page: 'owners-manual' };
  if (segments.length === 1 && first === 'about') return { page: 'about' };
  if (segments.length === 1 && first === 'test-ride') {
    const prefillUnitId = query.get('unitId') || undefined;
    return { page: 'test-ride', prefillUnitId };
  }
  if (segments.length === 1 && first === 'contact') {
    const productId = query.get('productId') || undefined;
    return { page: 'contact', productId };
  }
  return null;
}

export function routeFromBrowserLocation(): WebsiteRoute {
  return parseWebsitePath(window.location.pathname, window.location.search) ?? { page: 'home' };
}
