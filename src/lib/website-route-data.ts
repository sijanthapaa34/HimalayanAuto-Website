import { cache } from 'react';
import { publicService, websiteService } from '@/lib/backend/services';
import { SERVER_API_HEADERS } from '@/lib/backend/server';

export const getPublishedMotorcycles = cache(() => websiteService.motorcycles(SERVER_API_HEADERS));
export const getPublishedProducts = cache((type: 'SPARE_PART' | 'ACCESSORY') =>
  websiteService.products(type, SERVER_API_HEADERS),
);
export const getPublicMotorcycle = cache((slug: string) =>
  websiteService.motorcycleDetail(slug, SERVER_API_HEADERS),
);
export const getPublicProduct = cache((id: string) =>
  websiteService.productDetail(id, SERVER_API_HEADERS),
);
// export const getPublicCmsPage = cache((slug: string) =>
//   publicService.cmsPage(slug, SERVER_API_HEADERS),
// );
export const getPublicMotorcycleBySlug = cache(async (slug: string) => {
  const motorcycles = await getPublishedMotorcycles();

  const motorcycle = motorcycles.find(
    (item) => item.slug === slug
  );

  if (!motorcycle) return null;

  return websiteService.motorcycleDetail(
    motorcycle.id,
    SERVER_API_HEADERS
  );
});