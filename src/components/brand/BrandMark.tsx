import Image from 'next/image';
import { cn } from '@/lib/utils';

/**
 * Himalayan Auto Nexus brand lockup — the single source of truth for the
 * dealership logo. The emblem from logo.png sits next to a two-line mono
 * wordmark ("HIMALAYAN" over a wide-tracked "AUTO NEXUS").
 * Shared by the public website and the staff dashboard so every surface
 * renders the same logo.
 *
 * tone picks the surface the lockup sits on: 'dark' (graphite chrome, hero
 * panels, footer) renders the wordmark in white; 'light' (pale page header)
 * renders it in graphite ink with a readable sky-blue sub-line.
 */
export function BrandMark({
  size = 'md',
  tone = 'dark',
  className,
}: {
  size?: 'sm' | 'md';
  tone?: 'dark' | 'light';
  className?: string;
}) {
  const small = size === 'sm';
  const light = tone === 'light';
  return (
    <span className={cn('flex items-center', small ? 'gap-2' : 'gap-2.5', className)}>
      <span
        aria-hidden="true"
        className={cn(
          'relative block shrink-0 overflow-hidden',
          small ? 'h-8 w-16' : 'h-10 w-20'
        )}
      >
        <Image
          src="/logo-emblem.png"
          alt=""
          fill
          sizes={small ? '64px' : '80px'}
          className="object-contain"
        />
      </span>
      <span className="flex min-w-0 flex-col leading-none">
        <span
          className={cn(
            'whitespace-nowrap font-mono font-bold tracking-[0.18em]',
            light ? 'text-ink' : 'text-white',
            small ? 'text-xs' : 'text-sm',
          )}
        >
          HIMALAYAN
        </span>
        <span
          className={cn(
            'whitespace-nowrap font-mono tracking-[0.4em]',
            light ? 'text-accent-strong' : 'text-accent-brand',
            small ? 'mt-0.5 text-[9px]' : 'mt-1 text-[10px]',
          )}
        >
          AUTO NEXUS
        </span>
      </span>
    </span>
  );
}
