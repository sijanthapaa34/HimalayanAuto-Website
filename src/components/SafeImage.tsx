'use client';

import { useState } from 'react';
import { Bike } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SafeImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackClassName?: string;
  loading?: 'lazy' | 'eager';
}

/**
 * Image with graceful fallback — used everywhere for product/bike imagery.
 * Falls back to a branded gradient tile when the asset is missing or fails.
 */
export function SafeImage({ src, alt, className, fallbackClassName, loading = 'lazy' }: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          'flex items-center justify-center bg-gradient-to-br from-[#334650] via-[#24313a] to-[#1a1b1c]',
          className,
          fallbackClassName,
        )}
      >
        <Bike className="h-10 w-10 text-white/25" aria-hidden />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading={loading}
      onError={() => setFailed(true)}
      draggable={false}
    />
  );
}
