'use client';

import { cn } from '@/lib/utils';
import {
  INQUIRY_STATUS_LABELS,
  INQUIRY_TYPE_LABELS,
  MOVEMENT_TYPE_LABELS,
  PUBLISH_STATUS_LABELS,
  STOCK_STATUS_LABELS,
  type AvailabilityKey,
} from '@/lib/public-status';

const dot = 'mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle';

/** Public availability badge (derived server-side, colors per design system). */
export function AvailabilityBadge({ availability, label, className }: { availability: AvailabilityKey; label: string; className?: string }) {
  const tone: Record<AvailabilityKey, string> = {
    AVAILABLE: 'bg-[#46875c]/10 text-[#38704c] [&_.dot]:bg-[#46875c]',
    LIMITED: 'bg-[#a18347]/12 text-[#7c6434] [&_.dot]:bg-[#a18347]',
    RESERVED: 'bg-[#466a8e]/10 text-[#3a5674] [&_.dot]:bg-[#466a8e]',
    SOLD: 'bg-[#92453e]/10 text-[#7a3a35] [&_.dot]:bg-[#92453e]',
    CONTACT: 'bg-black/5 text-[#4b5257] [&_.dot]:bg-[#6f7578]',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap',
        tone[availability],
        className,
      )}
    >
      <span className={cn(dot, 'dot')} aria-hidden />
      {label}
    </span>
  );
}

/** Internal stock status badge (dashboard only). */
export function StockStatusBadge({ status, className }: { status: string; className?: string }) {
  const tone: Record<string, string> = {
    AVAILABLE: 'bg-[#46875c]/10 text-[#38704c] [&_.dot]:bg-[#46875c]',
    RESERVED: 'bg-[#466a8e]/10 text-[#3a5674] [&_.dot]:bg-[#466a8e]',
    SOLD: 'bg-[#92453e]/10 text-[#7a3a35] [&_.dot]:bg-[#92453e]',
    IN_TRANSIT: 'bg-[#a18347]/12 text-[#7c6434] [&_.dot]:bg-[#a18347]',
    UNDER_INSPECTION: 'bg-[#6f7578]/10 text-[#4b5257] [&_.dot]:bg-[#6f7578]',
    UNAVAILABLE: 'bg-black/5 text-[#4b5257] [&_.dot]:bg-[#6f7578]',
  };
  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap', tone[status] ?? tone.UNAVAILABLE, className)}>
      <span className={cn(dot, 'dot')} aria-hidden />
      {STOCK_STATUS_LABELS[status] ?? status}
    </span>
  );
}

/** Website publishing workflow badge (dashboard only). */
export function PublishStatusBadge({ status, className }: { status: string; className?: string }) {
  const tone: Record<string, string> = {
    PUBLISHED: 'bg-[#46875c]/10 text-[#38704c] [&_.dot]:bg-[#46875c]',
    DRAFT: 'bg-black/5 text-[#4b5257] [&_.dot]:bg-[#8a9095]',
    UNPUBLISHED: 'bg-[#a18347]/12 text-[#7c6434] [&_.dot]:bg-[#a18347]',
    ARCHIVED: 'bg-[#6f7578]/10 text-[#565d61] [&_.dot]:bg-[#8a9095]',
  };
  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap', tone[status] ?? tone.DRAFT, className)}>
      <span className={cn(dot, 'dot')} aria-hidden />
      {PUBLISH_STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function InquiryStatusBadge({ status, className }: { status: string; className?: string }) {
  const tone: Record<string, string> = {
    NEW: 'bg-[#3681a6]/10 text-[#2b6a8a] [&_.dot]:bg-[#3681a6]',
    CONTACTED: 'bg-[#466a8e]/10 text-[#3a5674] [&_.dot]:bg-[#466a8e]',
    ASSIGNED: 'bg-[#a18347]/12 text-[#7c6434] [&_.dot]:bg-[#a18347]',
    IN_PROGRESS: 'bg-[#a18347]/12 text-[#7c6434] [&_.dot]:bg-[#a18347]',
    CONVERTED: 'bg-[#46875c]/10 text-[#38704c] [&_.dot]:bg-[#46875c]',
    CLOSED: 'bg-black/5 text-[#4b5257] [&_.dot]:bg-[#8a9095]',
  };
  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap', tone[status] ?? tone.NEW, className)}>
      <span className={cn(dot, 'dot')} aria-hidden />
      {INQUIRY_STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function InquiryTypeBadge({ type, className }: { type: string; className?: string }) {
  const tone: Record<string, string> = {
    TEST_RIDE: 'bg-[#3681a6]/10 text-[#2b6a8a]',
    MOTORCYCLE: 'bg-[#46875c]/10 text-[#38704c]',
    ACCESSORY: 'bg-[#7c5ca8]/10 text-[#5f4483]',
    PART: 'bg-[#a18347]/12 text-[#7c6434]',
    GENERAL: 'bg-black/5 text-[#4b5257]',
    CALLBACK: 'bg-[#466a8e]/10 text-[#3a5674]',
  };
  return (
    <span className={cn('inline-flex items-center rounded-md border border-black/5 px-2 py-0.5 text-xs font-medium', tone[type] ?? tone.GENERAL, className)}>
      {INQUIRY_TYPE_LABELS[type] ?? type}
    </span>
  );
}

export function MovementTypeBadge({ type, className }: { type: string; className?: string }) {
  const tone: Record<string, string> = {
    RECEIVE: 'bg-[#46875c]/10 text-[#38704c]',
    ISSUE: 'bg-[#92453e]/10 text-[#7a3a35]',
    ADJUST: 'bg-[#466a8e]/10 text-[#3a5674]',
    DAMAGE: 'bg-black/5 text-[#4b5257]',
    RETURN: 'bg-[#a18347]/12 text-[#7c6434]',
  };
  return (
    <span className={cn('inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium', tone[type] ?? tone.ADJUST, className)}>
      {MOVEMENT_TYPE_LABELS[type] ?? type}
    </span>
  );
}
