'use client';

// Scroll-reveal wrapper — fades/slides its content in the first time its top
// edge crosses the reveal line (~94% of the viewport) while scrolling
// (CFMOTO/KTM-style section reveals).
//
// Implementation notes:
// - Uses a rAF-throttled scroll listener instead of IntersectionObserver:
//   IO can miss elements that are jumped PAST within a single frame (instant
//   anchor jumps, fast flicks) because "not intersecting below → not
//   intersecting above" is not an intersection change. The scroll check
//   reveals anything whose top has risen above the line, even if it is now
//   above the viewport, so nothing can end up stuck invisible.
// - Toggles the CSS `.is-shown` class imperatively — React never re-renders.
// - Content already on screen at mount is shown synchronously in
//   useLayoutEffect (before first paint — no flash).
// - Reduced-motion users get everything instantly via the CSS media query,
//   with zero JS involvement.

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  /** Stagger offset in ms (use for grids / card rails). */
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    let frame = 0;

    const check = () => {
      frame = 0;
      if (el.getBoundingClientRect().top < window.innerHeight * 0.94) {
        el.classList.add('is-shown');
        window.removeEventListener('scroll', onScroll);
        return true;
      }
      return false;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };

    // Initial synchronous check (covers "already in view at mount" without
    // waiting for the first scroll event).
    if (!check()) {
      window.addEventListener('scroll', onScroll, { passive: true });
    }
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div
      ref={ref}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
      className={cn('reveal', className)}
    >
      {children}
    </div>
  );
}
