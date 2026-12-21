// 'use client';

// import { useCallback, useEffect, useState } from 'react';
// import { publicService } from '@/lib/backend/services';
// import type { CmsPageResponse } from '@/lib/backend/types';

// export function usePublicCmsPage(slug: string, initialPage: CmsPageResponse | null = null) {
//   const initialMatches = initialPage?.slug === slug;
//   const [page, setPage] = useState<CmsPageResponse | null>(initialMatches ? initialPage : null);
//   const [loading, setLoading] = useState(!initialMatches);
//   const [error, setError] = useState<string | null>(null);
//   const [retry, setRetry] = useState(0);

//   const load = useCallback(async () => {
//     setLoading(true);
//     setError(null);
//     try {
//       setPage(await publicService.cmsPage(slug));
//     } catch (err) {
//       setError(err instanceof Error ? err.message : 'Failed to load page content.');
//     } finally {
//       setLoading(false);
//     }
//   }, [slug]);

//   useEffect(() => {
//     if (initialMatches) return;
//     void load();
//   }, [initialMatches, load, retry]);

//   return { page, loading, error, retry: () => setRetry((value) => value + 1) };
// }
