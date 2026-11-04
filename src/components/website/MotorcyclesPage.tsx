'use client';

// Motorcycle inventory page: fetches all published bikes once, then filters,
// searches and sorts entirely client-side.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { SearchX, TriangleAlert } from 'lucide-react';
import { apiGet } from '@/lib/client-api';
import type { PublicMotorcycle } from '@/lib/types';
import { CATEGORY_LABELS, type AvailabilityKey } from '@/lib/public-status';
import { useApp } from '@/components/providers/AppProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { MotorcycleCard } from '@/components/website/MotorcycleCard';
import { cn } from '@/lib/utils';

const AVAILABILITY_OPTIONS: { value: AvailabilityKey | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'All availability' },
  { value: 'AVAILABLE', label: 'Available for purchase' },
  { value: 'LIMITED', label: 'Limited availability' },
  { value: 'RESERVED', label: 'Reserved' },
  { value: 'SOLD', label: 'Sold' },
];

const SORT_OPTIONS = [
  { value: 'featured', label: 'Featured first' },
  { value: 'price-asc', label: 'Price: low → high' },
  { value: 'price-desc', label: 'Price: high → low' },
  { value: 'newest', label: 'Newest' },
] as const;

type SortValue = (typeof SORT_OPTIONS)[number]['value'];

export function MotorcyclesPage() {
  const { navigate } = useApp();
  const [bikes, setBikes] = useState<PublicMotorcycle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [category, setCategory] = useState('ALL');
  const [availability, setAvailability] = useState<AvailabilityKey | 'ALL'>('ALL');
  const [sort, setSort] = useState<SortValue>('featured');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<{ motorcycles: PublicMotorcycle[] }>('/api/public/motorcycles');
      setBikes(res.motorcycles ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load motorcycles.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const categories = useMemo(() => Array.from(new Set(bikes.map((b) => b.category))), [bikes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = bikes.filter((b) => {
      if (category !== 'ALL' && b.category !== category) return false;
      if (availability !== 'ALL' && b.availability !== availability) return false;
      if (q && !`${b.brand} ${b.name} ${b.category}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const sorted = [...list];
    switch (sort) {
      case 'price-asc':
        sorted.sort((a, b) => a.priceNpr - b.priceNpr);
        break;
      case 'price-desc':
        sorted.sort((a, b) => b.priceNpr - a.priceNpr);
        break;
      case 'newest':
        sorted.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
        break;
      default:
        sorted.sort((a, b) => Number(b.featured) - Number(a.featured) || a.priceNpr - b.priceNpr);
    }
    return sorted;
  }, [bikes, category, availability, query, sort]);

  const clearFilters = useCallback(() => {
    setCategory('ALL');
    setAvailability('ALL');
    setSort('featured');
    setQuery('');
  }, []);

  const openMotorcycle = useCallback(
    (slug: string) => navigate({ page: 'motorcycle-detail', slug }),
    [navigate],
  );

  const countText = loading
    ? ''
    : bikes.length === 0
      ? 'Our showroom list is being updated — please check back soon.'
      : filtered.length === bikes.length
        ? `${filtered.length} model${filtered.length === 1 ? '' : 's'} available at Buddha Chowk`
        : `${filtered.length} of ${bikes.length} models available at Buddha Chowk`;

  return (
    <section className="py-14 md:py-20">
      <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-accent-brand">Inventory</p>
        <h1 className="mt-2 font-serif text-3xl font-bold text-ink md:text-4xl">Motorcycles</h1>
        <p className="mt-3 text-sm text-[#6f7578] md:text-base">{countText}</p>

        {loading ? (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-80 rounded-lg" />
            ))}
          </div>
        ) : error ? (
          <div className="mt-10 flex flex-col items-center rounded-lg border border-line bg-mist px-6 py-14 text-center">
            <TriangleAlert className="h-8 w-8 text-warn" aria-hidden />
            <h2 className="mt-3 font-serif text-xl font-semibold text-ink">We couldn&apos;t load the inventory</h2>
            <p className="mt-1 text-sm text-[#6f7578]">{error} — please try again.</p>
            <Button
              onClick={() => void load()}
              className="mt-5 min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep"
            >
              Try again
            </Button>
          </div>
        ) : (
          <>
            <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by category">
                <FilterChip label="All" active={category === 'ALL'} onClick={() => setCategory('ALL')} />
                {categories.map((c) => (
                  <FilterChip
                    key={c}
                    label={CATEGORY_LABELS[c] ?? c}
                    active={category === c}
                    onClick={() => setCategory(c)}
                  />
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Select
                  value={availability}
                  onValueChange={(v) => setAvailability(v as AvailabilityKey | 'ALL')}
                >
                  <SelectTrigger aria-label="Filter by availability" className="min-h-11 w-full sm:w-52">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AVAILABILITY_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={sort} onValueChange={(v) => setSort(v as SortValue)}>
                  <SelectTrigger aria-label="Sort motorcycles" className="min-h-11 w-full sm:w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SORT_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search models…"
                  aria-label="Search models"
                  className="min-h-11 w-full sm:w-56"
                />
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="mt-10 flex flex-col items-center rounded-lg border border-line bg-mist px-6 py-14 text-center">
                <SearchX className="h-8 w-8 text-[#6f7578]" aria-hidden />
                <h2 className="mt-3 font-serif text-xl font-semibold text-ink">
                  No motorcycles match these filters
                </h2>
                <p className="mt-1 text-sm text-[#6f7578]">
                  Try a different category, availability or search term.
                </p>
                <Button variant="outline" onClick={clearFilters} className="mt-5 min-h-11">
                  Clear filters
                </Button>
              </div>
            ) : (
              <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((mc) => (
                  <MotorcycleCard key={mc.id} mc={mc} onOpen={openMotorcycle} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'min-h-11 rounded-full border px-4 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent-brand',
        active
          ? 'border-ink bg-ink text-white'
          : 'border-line bg-white text-steel hover:border-ink hover:text-ink',
      )}
    >
      {label}
    </button>
  );
}
