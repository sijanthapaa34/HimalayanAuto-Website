/**
 * Display labels + badge tones for the Spring backend enums.
 * Enum values are the exact serialized names — labels are presentation only.
 */

import type {
  CustomerType, InquiryStatus, InventoryItemType, JobCardStatus, MotorcycleStatus,
  PaymentMethod, PaymentStatus, PurchaseOrderStatus, SaleStatus, ServiceType,
  StockBucket, StockMovementType, TestRideStatus,
} from './types';

type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'neutral' | 'accent' | 'purple';

export function humanize(value: string | null | undefined): string {
  if (!value) return '—';
  return value
    .toLowerCase()
    .split('_')
    .map((w) => (w.length <= 2 && w.length > 0 ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

const MC_STATUS: Record<MotorcycleStatus, { label: string; tone: Tone }> = {
  ORDERED: { label: 'Ordered', tone: 'neutral' },
  IN_TRANSIT: { label: 'In transit', tone: 'info' },
  RECEIVED: { label: 'Received', tone: 'info' },
  INSPECTED: { label: 'Inspected', tone: 'accent' },
  AVAILABLE: { label: 'Available', tone: 'ok' },
  RESERVED: { label: 'Reserved', tone: 'warn' },
  SOLD: { label: 'Sold', tone: 'purple' },
  DELIVERED: { label: 'Delivered', tone: 'ok' },
  DAMAGED: { label: 'Damaged', tone: 'bad' },
  RETURNED: { label: 'Returned', tone: 'warn' },
  OUTSIDER: { label: 'Outsider unit', tone: 'neutral' },
  DISCONTINUED: { label: 'Discontinued', tone: 'neutral' },
  WRITTEN_OFF: { label: 'Written off', tone: 'bad' },
};

const SALE_STATUS: Record<SaleStatus, { label: string; tone: Tone }> = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  INVOICED: { label: 'Invoiced', tone: 'accent' },
  PAID: { label: 'Paid', tone: 'ok' },
  PARTIAL: { label: 'Partly paid', tone: 'warn' },
  REFUNDED: { label: 'Refunded', tone: 'bad' },
  CANCELLED: { label: 'Cancelled', tone: 'bad' },
};

const PAY_STATUS: Record<PaymentStatus, { label: string; tone: Tone }> = {
  UNPAID: { label: 'Unpaid', tone: 'bad' },
  PENDING: { label: 'Pending', tone: 'warn' },
  CLEARED: { label: 'Cleared', tone: 'ok' },
  BOUNCED: { label: 'Bounced', tone: 'bad' },
  REFUNDED: { label: 'Refunded', tone: 'neutral' },
};

const JOB_STATUS: Record<JobCardStatus, { label: string; tone: Tone }> = {
  CREATED: { label: 'Created', tone: 'neutral' },
  DIAGNOSING: { label: 'Diagnosing', tone: 'info' },
  AWAITING_APPROVAL: { label: 'Awaiting approval', tone: 'warn' },
  APPROVED: { label: 'Approved', tone: 'accent' },
  IN_PROGRESS: { label: 'In progress', tone: 'accent' },
  QUALITY_CHECK: { label: 'Quality check', tone: 'info' },
  READY_FOR_DELIVERY: { label: 'Ready for delivery', tone: 'ok' },
  DELIVERED: { label: 'Delivered', tone: 'ok' },
  CANCELLED_BY_CUSTOMER: { label: 'Cancelled by customer', tone: 'bad' },
  CANCELLED_BY_SHOWROOM: { label: 'Cancelled by showroom', tone: 'bad' },
};

const INQUIRY_STATUS: Record<InquiryStatus, { label: string; tone: Tone }> = {
  NEW: { label: 'New', tone: 'accent' },
  ACKNOWLEDGED: { label: 'Acknowledged', tone: 'info' },
  IN_PROGRESS: { label: 'In progress', tone: 'accent' },
  TEST_RIDE_BOOKED: { label: 'Test ride booked', tone: 'purple' },
  CONVERTED: { label: 'Converted', tone: 'ok' },
  LOST: { label: 'Lost', tone: 'bad' },
  LOST_TO_COMPETITOR: { label: 'Lost to competitor', tone: 'bad' },
  NURTURING: { label: 'Nurturing', tone: 'warn' },
  DUPLICATE: { label: 'Duplicate', tone: 'neutral' },
  INVALID: { label: 'Invalid', tone: 'neutral' },
};

const TEST_RIDE_STATUS: Record<TestRideStatus, { label: string; tone: Tone }> = {
  REQUESTED: { label: 'Requested', tone: 'accent' },
  CONFIRMED: { label: 'Confirmed', tone: 'info' },
  NO_SHOW: { label: 'No show', tone: 'warn' },
  IN_PROGRESS: { label: 'On the road', tone: 'accent' },
  COMPLETED: { label: 'Completed', tone: 'ok' },
  CANCELLED_BY_CUSTOMER: { label: 'Cancelled by customer', tone: 'bad' },
  CANCELLED_BY_SHOWROOM: { label: 'Cancelled by showroom', tone: 'bad' },
};

const SERVICE_TYPE_LABELS: Record<ServiceType, string> = {
  REGULAR_SERVICE: 'Regular service',
  REPAIR: 'Repair',
  WARRANTY_SERVICE: 'Warranty service',
  ACCIDENT_REPAIR: 'Accident repair',
  PRE_DELIVERY_INSPECTION: 'Pre-delivery inspection',
  PARTS_FITTING: 'Parts fitting',
  ELECTRICAL_WORK: 'Electrical work',
  OTHER: 'Other work',
};

const MOVEMENT_LABELS: Record<StockMovementType, { label: string; tone: Tone; sign: 1 | -1 | 0 }> = {
  RECEIVE: { label: 'Received in', tone: 'ok', sign: 1 },
  ISSUE: { label: 'Issued out', tone: 'warn', sign: -1 },
  SALE: { label: 'Sold', tone: 'purple', sign: -1 },
  ADJUST: { label: 'Adjustment', tone: 'info', sign: 0 },
  TRANSFER: { label: 'Transfer', tone: 'neutral', sign: 0 },
  RETURN: { label: 'Customer return', tone: 'ok', sign: 1 },
  DAMAGE: { label: 'Damaged', tone: 'bad', sign: -1 },
};

const CUSTOMER_TYPE_LABELS: Record<CustomerType, string> = {
  INDIVIDUAL: 'Individual',
  CORPORATE: 'Corporate',
  FOREIGN_TOURIST: 'Foreign tourist',
};

export const mcStatusMeta = (s: MotorcycleStatus) => MC_STATUS[s] ?? { label: humanize(s), tone: 'neutral' as Tone };
export const saleStatusMeta = (s: SaleStatus) => SALE_STATUS[s] ?? { label: humanize(s), tone: 'neutral' as Tone };
export const paymentStatusMeta = (s: PaymentStatus) => PAY_STATUS[s] ?? { label: humanize(s), tone: 'neutral' as Tone };
export const jobStatusMeta = (s: JobCardStatus) => JOB_STATUS[s] ?? { label: humanize(s), tone: 'neutral' as Tone };
export const inquiryStatusMeta = (s: InquiryStatus) => INQUIRY_STATUS[s] ?? { label: humanize(s), tone: 'neutral' as Tone };
export const testRideStatusMeta = (s: TestRideStatus) => TEST_RIDE_STATUS[s] ?? { label: humanize(s), tone: 'neutral' as Tone };
export const serviceTypeLabel = (s: ServiceType) => SERVICE_TYPE_LABELS[s] ?? humanize(s);
export const movementMeta = (s: StockMovementType) => MOVEMENT_LABELS[s] ?? { label: humanize(s), tone: 'neutral' as Tone, sign: 0 as const };
export const customerTypeLabel = (t: CustomerType) => CUSTOMER_TYPE_LABELS[t] ?? humanize(t);
export const paymentMethodLabel = (m: PaymentMethod) => humanize(m);
export const itemTypeLabel = (t: InventoryItemType) => (t === 'SPARE_PART' ? 'Spare part' : 'Accessory');
export const stockBucketMeta = (b: StockBucket): { label: string; tone: Tone } =>
  b === 'IN_STOCK' ? { label: 'In stock', tone: 'ok' } : b === 'LOW_STOCK' ? { label: 'Low stock', tone: 'warn' } : { label: 'Out of stock', tone: 'bad' };
export const poStatusMeta = (s: PurchaseOrderStatus | string): { label: string; tone: Tone } => {
  const map: Record<string, { label: string; tone: Tone }> = {
    DRAFT: { label: 'Draft', tone: 'neutral' },
    SUBMITTED: { label: 'Submitted', tone: 'info' },
    APPROVED: { label: 'Approved', tone: 'accent' },
    ORDERED: { label: 'Ordered', tone: 'info' },
    PARTIAL_RECEIVED: { label: 'Partly received', tone: 'warn' },
    RECEIVED: { label: 'Received', tone: 'ok' },
    CLOSED: { label: 'Closed', tone: 'neutral' },
    CANCELLED: { label: 'Cancelled', tone: 'bad' },
  };
  return map[s] ?? { label: humanize(s), tone: 'neutral' };
};
export const computedPaymentMeta = (s: 'PAID' | 'PARTIAL' | 'UNPAID'): { label: string; tone: Tone } =>
  s === 'PAID' ? { label: 'Paid', tone: 'ok' } : s === 'PARTIAL' ? { label: 'Partly paid', tone: 'warn' } : { label: 'Unpaid', tone: 'bad' };

/** Tone → badge classes (literal hexes, matching the design system). */
export const toneClasses: Record<Tone, string> = {
  ok: 'bg-[#46875c]/10 text-[#356b47] border-[#46875c]/25',
  warn: 'bg-[#a18347]/10 text-[#7d6436] border-[#a18347]/25',
  bad: 'bg-[#92453e]/10 text-[#7a3932] border-[#92453e]/25',
  info: 'bg-[#466a8e]/10 text-[#3a5878] border-[#466a8e]/25',
  neutral: 'bg-black/5 text-[#4b5257] border-black/10',
  accent: 'bg-[#3681a6]/10 text-[#2b6a8a] border-[#3681a6]/25',
  purple: 'bg-[#7c5ca8]/10 text-[#5f4483] border-[#7c5ca8]/25',
};

/** Documented motorcycle status state machine (backend enforces; UI mirrors for menu options). */
export const MC_TRANSITIONS: Partial<Record<MotorcycleStatus, MotorcycleStatus[]>> = {
  ORDERED: ['IN_TRANSIT'],
  IN_TRANSIT: ['RECEIVED', 'DAMAGED'],
  RECEIVED: ['INSPECTED', 'DAMAGED'],
  INSPECTED: ['AVAILABLE', 'DAMAGED'],
  AVAILABLE: ['DAMAGED', 'DISCONTINUED', 'WRITTEN_OFF'],
  SOLD: ['DELIVERED'],
  DAMAGED: ['INSPECTED', 'WRITTEN_OFF'],
  RETURNED: ['INSPECTED'],
};

/** Job card status machine (backend enforces; UI mirrors). */
export const JOB_TRANSITIONS: Partial<Record<JobCardStatus, JobCardStatus[]>> = {
  CREATED: ['DIAGNOSING', 'CANCELLED_BY_SHOWROOM'],
  DIAGNOSING: ['AWAITING_APPROVAL', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_SHOWROOM'],
  AWAITING_APPROVAL: ['APPROVED', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_SHOWROOM'],
  APPROVED: ['IN_PROGRESS', 'CANCELLED_BY_SHOWROOM'],
  IN_PROGRESS: ['QUALITY_CHECK'],
  QUALITY_CHECK: ['IN_PROGRESS'],
  READY_FOR_DELIVERY: ['DELIVERED'],
};
