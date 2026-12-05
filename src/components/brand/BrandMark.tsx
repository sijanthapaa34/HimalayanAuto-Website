import { cn } from '@/lib/utils';

/**
 * Himalayan Auto Nexus brand lockup — the single source of truth for the
 * dealership logo. A geometric twin-peak mark inside a square outline sits
 * next to a two-line mono wordmark ("HIMALAYAN" over a wide-tracked
 * "AUTO NEXUS"), matching the site's technical-blue KTM-inspired design
 * language. Shared by the public website and the staff dashboard so every
 * surface renders the same logo.
 */
export function BrandMark({
  size = 'md',
  className,
}: {
  size?: 'sm' | 'md';
  className?: string;
}) {
  const small = size === 'sm';
  return (
    <span className={cn('flex items-center', small ? 'gap-2' : 'gap-2.5', className)}>
      <svg
        viewBox="0 0 28 28"
        aria-hidden
        className={cn('shrink-0 text-accent-brand', small ? 'h-6 w-6' : 'h-8 w-8')}
      >
        <rect
          x="1.25"
          y="1.25"
          width="25.5"
          height="25.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path d="M4.5 21.75 L11.5 9 L15.75 15.5 L18.25 12 L23.5 21.75 Z" fill="currentColor" />
      </svg>
      <span className="flex min-w-0 flex-col leading-none">
        <span
          className={cn(
            'whitespace-nowrap font-mono font-bold tracking-[0.18em] text-white',
            small ? 'text-xs' : 'text-sm',
          )}
        >
          HIMALAYAN
        </span>
        <span
          className={cn(
            'whitespace-nowrap font-mono tracking-[0.4em] text-accent-brand',
            small ? 'mt-0.5 text-[9px]' : 'mt-1 text-[10px]',
          )}
        >
          AUTO NEXUS
        </span>
      </span>
    </span>
  );
}
