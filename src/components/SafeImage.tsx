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
          'flex items-center justify-center bg-gradient-to-br from-[#3A4550] via-[#2B343C] to-[#1F262C]',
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
      decoding="async"
      onError={() => setFailed(true)}
      draggable={false}
    />
  );
}
