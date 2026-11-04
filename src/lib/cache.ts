// Tiny in-memory cache with TTL for public API responses.
// Admin mutations call invalidatePublicCache() so inventory/publish changes
// are reflected on the website immediately (caching + invalidation).

type Entry = { value: unknown; expires: number };

const store = new Map<string, Entry>();
const PUBLIC_PREFIX = 'public:';

export function cacheGet<T>(key: string): T | null {
  const e = store.get(key);
  if (!e) return null;
  if (Date.now() > e.expires) {
    store.delete(key);
    return null;
  }
  return e.value as T;
}

export function cacheSet(key: string, value: unknown, ttlMs = 15_000): void {
  store.set(key, { value, expires: Date.now() + ttlMs });
}

/** Invalidate every cached public response — called after any admin write. */
export function invalidatePublicCache(): void {
  for (const key of store.keys()) {
    if (key.startsWith(PUBLIC_PREFIX)) store.delete(key);
  }
}
