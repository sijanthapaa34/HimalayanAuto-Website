/**
 * TypeScript contracts for the HimalayanAuto Spring Boot backend
 * (source of truth: backend DTO records + enums — see /home/z/HimalayanAuto).
 * Field names mirror the Jackson-serialized JSON exactly.
 */

// ─── Envelope & pagination ────────────────────────────────────────────────
export interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: { status: number; code: string; message: string; field?: string; details?: string };
  timestamp?: string;
}

/** Backend custom page wrapper (`PagedResponse`). */
export interface PagedResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

/** Raw Spring `Page` JSON (job cards, technicians, suppliers list). */
export interface SpringPage<T> {
  content: T[];
  pageable: Record<string, unknown>;
  totalElements: number;
  totalPages: number;
  last: boolean;
  size: number;
  number: number;
  numberOfElements: number;
  first: boolean;
  empty: boolean;
}

export type AnyPage<T> = PagedResponse<T> | SpringPage<T>;

// ─── Enums (serialized as exact names) ────────────────────────────────────
export type RoleSlug = 'ADMIN' | 'SERVICE' | 'SALES';

export type MotorcycleStatus =
  | 'ORDERED' | 'IN_TRANSIT' | 'RECEIVED' | 'INSPECTED' | 'AVAILABLE' | 'RESERVED'
  | 'SOLD' | 'DELIVERED' | 'DAMAGED' | 'RETURNED' | 'OUTSIDER' | 'DISCONTINUED' | 'WRITTEN_OFF';

export type SaleStatus = 'DRAFT' | 'INVOICED' | 'PAID' | 'PARTIAL' | 'REFUNDED' | 'CANCELLED';

export type PaymentStatus = 'UNPAID' | 'PENDING' | 'CLEARED' | 'BOUNCED' | 'REFUNDED';

export type PaymentMethod =
  | 'CASH' | 'BANK_TRANSFER' | 'CHEQUE' | 'ESEWA' | 'KHALTI' | 'FONEPAY'
  | 'FINANCE_COMPANY_DISBURSEMENT';

export type JobCardStatus =
  | 'CREATED' | 'DIAGNOSING' | 'AWAITING_APPROVAL' | 'APPROVED' | 'IN_PROGRESS'
  | 'QUALITY_CHECK' | 'READY_FOR_DELIVERY' | 'DELIVERED'
  | 'CANCELLED_BY_CUSTOMER' | 'CANCELLED_BY_SHOWROOM';

export type ServiceType =
  | 'REGULAR_SERVICE' | 'REPAIR' | 'WARRANTY_SERVICE' | 'ACCIDENT_REPAIR'
  | 'PRE_DELIVERY_INSPECTION' | 'PARTS_FITTING' | 'ELECTRICAL_WORK' | 'OTHER';

export type TestRideStatus =
  | 'REQUESTED' | 'CONFIRMED' | 'NO_SHOW' | 'IN_PROGRESS' | 'COMPLETED'
  | 'CANCELLED_BY_CUSTOMER' | 'CANCELLED_BY_SHOWROOM';

export type InquiryStatus =
  | 'NEW' | 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'TEST_RIDE_BOOKED' | 'CONVERTED'
  | 'LOST' | 'LOST_TO_COMPETITOR' | 'NURTURING' | 'DUPLICATE' | 'INVALID';

export type InquiryChannel =
  | 'WEBSITE_FORM' | 'WHATSAPP' | 'PHONE_CALL' | 'WALK_IN' | 'FACEBOOK' | 'INSTAGRAM'
  | 'REFERRAL' | 'PORTAL' | 'EMAIL';

export type CustomerType = 'INDIVIDUAL' | 'CORPORATE' | 'FOREIGN_TOURIST';

export type InventoryItemType = 'SPARE_PART' | 'ACCESSORY';

export type StockMovementType = 'RECEIVE' | 'ISSUE' | 'SALE' | 'ADJUST' | 'TRANSFER' | 'RETURN' | 'DAMAGE';

/** Purchase order status is a plain string lifecycle in the backend. */
export type PurchaseOrderStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'ORDERED' | 'PARTIAL_RECEIVED' | 'RECEIVED' | 'CLOSED' | 'CANCELLED';

/** Purchase-order payment status is computed: PAID | PARTIAL | UNPAID. */
export type ComputedPaymentStatus = 'PAID' | 'PARTIAL' | 'UNPAID';

/** Inventory list row status bucket. */
export type StockBucket = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';

// ─── Auth ─────────────────────────────────────────────────────────────────
export interface UserResponse {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  roles: RoleSlug[];
  permissions: string[];
  lastLoginAt: string | null;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: UserResponse;
}

// ─── Dashboard (`GET /api/dashboard`) ─────────────────────────────────────
export interface DashboardSaleRow {
  id: string;
  number: string | null;
  date: string | null;
  total: number;
  paymentStatus: ComputedPaymentStatus;
  status: string;
  customerName: string;
  userName: string | null;
}

export interface DashboardMovementRow {
  id: string;
  quantity: number;
  type: string; // RECEIVE is emitted as "PURCHASE_IN"
  reference: string | null;
  userName: string | null;
  createdAt: string;
  product: { id: string; name: string; sku: string } | null;
}

export interface DashboardJobRow {
  id: string;
  number: string;
  date: string | null;
  status: JobCardStatus;
  serviceType: ServiceType;
  total: number;
  customerName: string;
  bike: string;
  technicianName: string | null;
}

export interface DashboardPurchaseRow {
  id: string;
  number: string;
  date: string | null;
  status: string;
  paymentStatus: ComputedPaymentStatus;
  total: number;
  supplierName: string;
}

export interface DashboardLowStockItem {
  id: string;
  name: string;
  sku: string;
  stock: number;
  minStock: number;
  category: 'SPARE_PART' | 'ACCESSORY';
}

export interface DashboardPayload {
  salesToday: number;
  salesMonth: number;
  pendingPayments: number;
  pendingApprovals: { count: number; total: number };
  customersTotal: number;
  customersNewMonth: number;
  suppliersActive: number;
  lowStockItems: DashboardLowStockItem[];
  lowStockCount: number;
  outOfStockCount: number;
  motorcycles: { inStock: number; reserved: number; sold: number; inTransit: number; total: number };
  productsCount: { parts: number; accessories: number };
  jobCards: {
    today: number; pending: number; completedToday: number; overdue: number;
    open: number; inProgress: number; waitingParts: number; ready: number;
  };
  recentSales: DashboardSaleRow[];
  recentMovements: DashboardMovementRow[];
  recentJobCards: DashboardJobRow[];
  activeJobCards: DashboardJobRow[];
  recentPurchases: DashboardPurchaseRow[];
  salesByCategory30d: { category: 'MOTORCYCLE' | 'PARTS' | 'ACCESSORIES' | 'MIXED'; total: number }[];
  monthlySales: { month: string; total: number }[];
  serviceJobsMonthly: { month: string; count: number }[];
  inventoryDistribution: { category: string; count: number; stockValue: number }[];
  recentTransactions: DashboardSaleRow[];
  mySalesToday: { count: number; total: number };
  topProducts: { name: string; qty: number; revenue: number }[];
  topSellingProducts: { name: string; qty: number; revenue: number }[];
  motorcyclesAvailable: number;
  pendingPaymentsList: { id: string; number: string | null; customerName: string; balance: number; date: string | null }[];
}

// ─── Motorcycles ──────────────────────────────────────────────────────────
export interface MotorcycleListResponse {
  id: string;
  stockId: string;
  modelName: string;
  color: string | null;
  vin: string;
  engineNo: string;
  regNo: string | null;
  status: MotorcycleStatus;
  sellingPrice: number | null;
  costPrice: number;
}

export interface MotorcycleEventResponse {
  id: string;
  eventType: MotorcycleStatus;
  occurredAt: string;
  userId: string | null;
  reason: string | null;
}

export interface MotorcycleResponse {
  id: string;
  stockId: string;
  variantId: string;
  modelName: string;
  variantName: string | null;
  brandName: string | null;
  engineNo: string;
  vin: string;
  regNo: string | null;
  modelYear: number;
  color: string | null;
  colorHex: string | null;
  purchaseDate: string;
  costPrice: number;
  displacement: number | null;
  warranty: string | null;
  sellingPrice: number | null;
  description: string | null;
  isPricePublished: boolean;
  status: MotorcycleStatus;
  notes: string | null;
  customerId: string | null;
  salespersonId: string | null;
  deliveredAt: string | null;
  createdAt: string;
  events: MotorcycleEventResponse[];
}

export interface BrandRequest { name: string; logoUrl?: string; description?: string; displayOrder?: number }
export interface ModelRequest {
  name: string; modelYear?: number; displacement?: number; category?: string;
  warranty?: string; description?: string; websiteDescription?: string; isActive?: boolean; isPublished?: boolean;
}
export interface CreateSpecificationRequest { key: string; value: string; unit?: string; group?: string; displayOrder?: number }
export interface VariantRequest {
  name: string; color?: string; colorHex?: string; priceNpr?: number;
  isPublished?: boolean; displayOrder?: number; specifications?: CreateSpecificationRequest[];
}
export interface MotorcycleStockRequest {
  engineNo: string; vin: string; regNo?: string; modelYear: number;
  purchaseDate: string; costPrice: number; sellingPrice?: number; isPricePublished?: boolean; notes?: string;
}
export interface CreateMotorcycleRequest {
  brand: BrandRequest;
  model: ModelRequest;
  variant: VariantRequest;
  motorcycle: MotorcycleStockRequest;
}
export interface UpdateMotorcycleRequest { color?: string; regNo?: string; location?: string; notes?: string; isPricePublished?: boolean }
export interface UpdateSellPriceRequest { sellPrice: number; reason?: string }
export interface MotorcycleStatusUpdateRequest { newStatus: MotorcycleStatus; reason?: string }
export interface ReserveMotorcycleRequest {
  customerId: string; salespersonId?: string; depositAmount?: number;
  depositMethod?: string; depositReference?: string; holdHours?: number;
}

// ─── Inventory ────────────────────────────────────────────────────────────
export interface InventoryItemListResponse {
  id: string;
  name: string;
  size: string | null;
  sku: string;
  brandName: string | null;
  qtyOnHand: number;
  sellingPrice: number;
  costPrice: number;
  stockValue: number;
  location: string | null;
  minStock: number;
  maxStock: number | null;
  statusCategories: StockBucket[];
}

export interface CompatibilityResponse { modelId: string; modelName: string; modelSlug: string; notes: string | null; isOem: boolean }

export interface InventoryItemResponse {
  id: string;
  itemType: InventoryItemType;
  categorySlug: string;
  categoryName: string;
  subcategorySlug: string | null;
  subcategoryName: string | null;
  sku: string;
  barcode: string | null;
  name: string;
  size: string | null;
  brandName: string | null;
  manufacturerPartNo: string | null;
  costPrice: number;
  sellingPrice: number;
  minPrice: number | null;
  qtyOnHand: number;
  minStock: number;
  maxStock: number | null;
  location: string | null;
  secondaryLocation: string | null;
  warrantyMonths: number | null;
  imageUrl: string | null;
  description: string | null;
  isPublished: boolean;
  attributes: string | null;
  defaultSupplierId: string | null;
  defaultSupplierName: string | null;
  createdAt: string;
  updatedAt: string;
  compatibilities: CompatibilityResponse[];
}

export interface InventoryBrandRequest { name: string; logoUrl?: string; description?: string; displayOrder?: number }
export interface InventoryCategoryRequest { itemType: InventoryItemType; slug: string }
export interface InventorySubcategoryRequest { slug: string }
export interface InventoryProductRequest {
  name: string; manufacturerPartNo?: string; minStock?: number; maxStock?: number;
  skuPrefix: string; location?: string; secondaryLocation?: string; warrantyMonths?: number;
  description?: string; attributes?: Record<string, unknown>; defaultSupplierId?: string; isPublished?: boolean;
}
export interface InventoryVariantRequest {
  color: string; colorHex?: string; size?: string; barcode?: string;
  initialQuantity: number; costPrice: number; sellingPrice: number; minPrice?: number;
}
export interface CompatibilityRequest { modelId: string; notes?: string; isOem?: boolean }
export interface CreateInventoryVariantsRequest {
  brand: InventoryBrandRequest;
  category: InventoryCategoryRequest;
  subcategory: InventorySubcategoryRequest;
  product: InventoryProductRequest;
  variants: InventoryVariantRequest[];
  compatibilities?: CompatibilityRequest[];
}
export interface UpdateInventoryItemRequest {
  categoryId?: string; name?: string; manufacturerPartNo?: string; barcode?: string;
  minStock?: number; maxStock?: number; location?: string; secondaryLocation?: string;
  warrantyMonths?: number; description?: string; attributes?: string;
  defaultSupplierId?: string; isPublished?: boolean;
  costPrice?: number; sellingPrice?: number; minPrice?: number; clearMinPrice?: boolean;
  qtyOnHand?: number; stockAdjustmentReason?: string;
}
export interface StockAdjustmentRequest { qtyOnHand: number; location?: string; reason: string }
export interface UpdatePricingRequest { sellingPrice: number; minPrice?: number; reason?: string }
export interface UpdateCostPriceRequest { costPrice: number; reason?: string }

export interface LowStockAlert {
  id: string; sku: string; name: string; qtyOnHand: number; minStock: number; maxStock: number | null; suggestedReorderQty: number;
}

export interface StockMovementResponse {
  id: string;
  itemId: string;
  itemSku: string;
  itemName: string;
  movementType: StockMovementType;
  qtyDelta: number;
  qtyAfter: number;
  refType: string | null;
  refDisplay: string | null;
  reason: string | null;
  unitCost: number | null;
  userId: string | null;
  userName: string | null;
  createdAt: string;
}
export interface StockMovementCreateRequest {
  itemId: string; movementType: StockMovementType; qty: number;
  reason?: string; toLocation?: string; refId?: string; refType?: string; refDisplay?: string;
}

// ─── Public catalog ───────────────────────────────────────────────────────
export interface PublicMotorcycle {
  id: string;
  stockId: string;
  modelName: string;
  variantName: string;
  brandName: string;
  modelSlug: string;
  variantSlug: string;
  color: string | null;
  modelYear: number;
  sellingPrice: number | null;
  status: MotorcycleStatus;
  imageUrl: string | null;
}

export interface PublicSpecification { key: string; value: string; unit: string | null; group: string }
export interface PublicVariant {
  id: string;
  name: string;
  color: string | null;
  colorHex: string | null;
  priceNpr: number | null;
  specifications: PublicSpecification[] | null;
}
export interface PublicModelDetail {
  id: string;
  name: string;
  slug: string;
  category: string | null;
  displacement: number | null;
  brandName: string;
  brandSlug: string;
  heroImageUrl: string | null;
  description: string | null;
  variants: PublicVariant[] | null;
  specifications: PublicSpecification[] | null;
}

export interface PublicInventoryItem {
  id: string;
  sku: string;
  name: string;
  brandName: string | null;
  imageUrl: string | null;
  sellingPrice: number | null;
  itemType: InventoryItemType;
  categoryName: string | null;
  categorySlug: string | null;
  subcategoryName: string | null;
  subcategorySlug: string | null;
  attributes: string | null;
  qtyOnHand: number;
  inStock: boolean;
}

// ─── Purchasing ───────────────────────────────────────────────────────────
export interface SupplierListResponse {
  id: string; name: string; phone: string | null; email: string | null;
  contactPerson: string | null; isActive: boolean; purchaseCount: number; createdAt: string;
}
export interface SupplierResponse {
  id: string; name: string; pan: string | null; phone: string | null; email: string | null;
  address: string | null; contactPerson: string | null; contactPhone: string | null;
  isActive: boolean; notes: string | null; createdAt: string;
}
export interface CreateSupplierRequest {
  name: string; pan?: string; phone: string; email?: string; address?: string;
  contactPerson?: string; contactPhone?: string; notes?: string;
}
export interface UpdateSupplierRequest extends Partial<CreateSupplierRequest> { isActive?: boolean }

export interface PurchaseOrderItemResponse {
  id: string; inventoryItemId: string | null; itemSku: string | null; itemName: string | null;
  isMotorcycle: boolean; variantId: string | null; description: string | null;
  qty: number; qtyReceived: number; unitCost: number; lineTotal: number; supplierPartNo: string | null;
}
export interface PurchaseOrderListResponse {
  id: string; poNo: string; supplierName: string; poDate: string; invoiceNo: string | null;
  itemCount: number; grandTotal: number; paymentStatus: ComputedPaymentStatus; status: string;
}
export interface PurchaseOrderResponse {
  id: string; poNo: string; supplierId: string; supplierName: string;
  createdBy: string | null; createdByName: string | null; approvedBy: string | null;
  poDate: string; expectedDelivery: string | null; orderedAt: string | null;
  receivedAt: string | null; closedAt: string | null;
  status: PurchaseOrderStatus; paymentStatus: ComputedPaymentStatus;
  subtotal: number; taxAmount: number; shippingCost: number; grandTotal: number;
  paidAmount: number; notes: string | null; items: PurchaseOrderItemResponse[]; createdAt: string;
}
export interface CreatePurchaseOrderItemRequest {
  inventoryItemId?: string; isMotorcycle?: boolean; motorcycleId?: string;
  qty: number; unitCost: number; supplierPartNo?: string;
}
export interface CreatePurchaseOrderRequest {
  supplierId: string; invoiceNo?: string; expectedDelivery?: string; notes?: string;
  items: CreatePurchaseOrderItemRequest[];
}
export interface ReceiveGoodsRequest { poItemId: string; qtyReceived: number }

// ─── Customers ────────────────────────────────────────────────────────────
export interface CustomerResponse {
  id: string; name: string; phone: string; email: string | null; address: string | null;
  wardNo: string | null; city: string | null; district: string | null; province: string | null;
  type: CustomerType; panOrVat: string | null; consentSms: boolean; consentEmail: boolean;
  notes: string | null; acquisitionSource: string | null; createdAt: string;
}
export interface CreateCustomerRequest {
  name: string; phone: string; email?: string; address?: string; wardNo?: string;
  city?: string; district?: string; province?: string; type?: CustomerType;
  panOrVat?: string; consentSms?: boolean; consentEmail?: boolean; notes?: string; acquisitionSource?: string;
}
export type UpdateCustomerRequest = Partial<Omit<CreateCustomerRequest, 'phone'>>;

// ─── Sales & payments ─────────────────────────────────────────────────────
export interface SaleSummary {
  id: string; invoiceNo: string | null; customerName: string; salespersonName: string | null;
  subtotal: number; discount: number | null; grandTotal: number; paidAmount: number;
  outstanding: number; status: SaleStatus; invoicedAt: string | null; createdAt: string;
}
export interface SaleItemResponse {
  id: string; motorcycleId: string | null; inventoryItemId: string | null; itemSku: string | null;
  description: string; qty: number; unitPrice: number; lineDiscount: number | null; lineTotal: number;
}
export interface PaymentResponse {
  id: string; method: PaymentMethod; amount: number; status: PaymentStatus;
  reference: string | null; bankOrPayer: string | null; instrumentDate: string | null;
  clearedAt: string | null; recordedBy: string | null; createdAt: string;
}
export interface SaleResponse {
  id: string; invoiceNo: string | null; customerId: string | null; customerName: string;
  salespersonId: string | null; salespersonName: string | null;
  subtotal: number; discount: number | null; taxableAmount: number; vatAmount: number; grandTotal: number;
  paidAmount: number; outstanding: number; status: SaleStatus; invoicedAt: string | null; paidAt: string | null;
  items: SaleItemResponse[]; payments: PaymentResponse[]; createdAt: string;
}
export interface CreateSaleItemRequest {
  motorcycleId?: string; inventoryItemId?: string; description: string; itemSku?: string;
  qty: number; unitPrice: number; lineDiscount?: number;
}
export interface CreateSaleRequest {
  customerId?: string; customerName?: string; salespersonId?: string; discount?: number;
  notes?: string; items: CreateSaleItemRequest[];
}
export interface PosCheckoutRequest {
  customerId?: string; customerName?: string; items: CreateSaleItemRequest[];
  paymentMethod: PaymentMethod; amountPaid: number;
}
export interface PosCheckoutResponse { sale: SaleResponse; payment: PaymentResponse }
export interface RecordPaymentRequest {
  method: PaymentMethod; amount: number; reference?: string;
  bankOrPayer?: string; instrumentDate?: string;
}
export interface PaymentListItem {
  id: string; saleId: string; invoiceNo: string | null; customerName: string;
  method: PaymentMethod; amount: number; status: PaymentStatus; reference: string | null;
  bankOrPayer: string | null; instrumentDate: string | null; clearedAt: string | null;
  recordedBy: string | null; createdAt: string;
}

// ─── Service / workshop ───────────────────────────────────────────────────
export interface JobCardSummaryResponse {
  id: string; jobCardNo: string; status: JobCardStatus; customerName: string; customerPhone: string;
  bikeBrand: string | null; bikeModel: string | null; bikeRegNo: string | null;
  technicianName: string | null; createdAt: string; serviceType: ServiceType; total: number;
}
export interface JobCardPartResponse {
  id: string; inventoryItemId: string | null; partNo: string | null; description: string;
  qty: number; unitPrice: number; lineTotal: number; stockDeducted: boolean; isWarrantyPart: boolean; addedBy: string | null;
}
export interface JobCardResponse {
  id: string; jobCardNo: string; status: JobCardStatus; serviceType: ServiceType;
  customerId: string; customerName: string; customerPhone: string;
  motorcycleId: string | null; bikeBrand: string | null; bikeModel: string | null;
  bikeRegNo: string | null; bikeEngineNo: string | null; bikeColor: string | null;
  serviceAdvisorId: string | null; serviceAdvisorName: string | null;
  technicianId: string | null; technicianName: string | null;
  odometerKm: number | null; complaints: string[] | null; diagnosis: string | null;
  laborDescription: string | null; timeSpentMinutes: number | null; warrantyClaim: boolean;
  internalNotes: string | null; laborCharge: number; partsTotal: number; total: number;
  paidAmount: number; saleId: string | null; parts: JobCardPartResponse[];
  assignedAt: string | null; completedAt: string | null; deliveredAt: string | null; createdAt: string;
}
export interface BikeDetailsRequest { brand: string; model: string; regNo?: string; engineNo?: string; color?: string }
export interface CreateJobCardRequest {
  customerId: string; motorcycleId?: string; bikeDetails?: BikeDetailsRequest;
  technicianId?: string; odometerKm?: number; serviceType: ServiceType;
  complaints?: string[]; warrantyClaim?: boolean; laborDescription?: string;
  laborCharge?: number; internalNotes?: string;
}
export interface UpdateJobCardRequest {
  technicianId?: string; serviceType?: ServiceType; odometerKm?: number; complaints?: string;
  diagnosis?: string; laborDescription?: string; laborCharge?: number; timeSpentMinutes?: number;
  warrantyClaim?: boolean; internalNotes?: string;
}
export interface AdvanceJobCardStatusRequest { newStatus: JobCardStatus; reason?: string; collectedAmount?: number }
export interface AddJobCardPartRequest { inventoryItemId: string; qty: number; unitPrice?: number; isWarrantyPart?: boolean; reason?: string }
export interface AddJobCardLabourRequest { operation: string; rate: number; hoursSpent?: number; rateType?: string; technicianId?: string; notes?: string }
export interface TechnicianResponse { id: string; fullName: string; phone: string | null; createdAt: string }

// ─── CRM ──────────────────────────────────────────────────────────────────
export interface InquiryResponse {
  id: string; customerId: string | null; customerName: string; customerPhone: string;
  assignedTo: string | null; assignedToName: string | null; channel: InquiryChannel;
  subjectType: string; variantId: string | null; variantName: string | null;
  motorcycleId: string | null; motorcycleStockId: string | null; message: string;
  status: InquiryStatus; acknowledgedAt: string | null; followUpAt: string | null;
  outcomeNotes: string | null; createdAt: string;
}
export interface InquirySummary {
  id: string; customerName: string; customerPhone: string; subjectType: string;
  status: InquiryStatus; createdAt: string; followUpAt: string | null;
}
export interface UpdateInquiryRequest { status?: InquiryStatus; outcomeNotes?: string; followUpAt?: string }
export interface AssignInquiryRequest { assignedTo: string }
export interface PublicInquiryRequest {
  customerName: string; customerPhone: string; customerEmail?: string; message: string;
  subjectType?: string; variantId?: string; motorcycleId?: string;
}

export interface TestRideResponse {
  id: string; customerId: string | null; customerName: string; customerPhone: string;
  motorcycleId: string | null; motorcycleStockId: string | null;
  interestedVariantId: string | null; interestedVariantName: string | null;
  salespersonId: string | null; salespersonName: string | null;
  scheduledAt: string; durationMinutes: number | null; status: TestRideStatus;
  licenseNo: string | null; agreementUrl: string | null; feedbackNotes: string | null;
  customerRating: number | null; completedAt: string | null; cancelledAt: string | null;
  cancellationReason: string | null; createdAt: string;
}
export interface PublicTestRideRequest {
  customerName: string; customerPhone: string; customerEmail?: string;
  motorcycleId: string; interestedVariantId?: string; scheduledAt: string;
  durationMinutes?: number; notes?: string;
}
export interface UpdateTestRideRequest {
  salespersonId?: string; status?: TestRideStatus; licenseNo?: string; agreementUrl?: string;
  feedbackNotes?: string; customerRating?: number; cancellationReason?: string;
}

// ─── Users / team (ADMIN) ─────────────────────────────────────────────────
export interface UserManagementSummary { id: string; fullName: string; isActive: boolean; roles: RoleSlug[] }
export interface RoleResponse { id: string; slug: RoleSlug; name: string; description: string | null; isSystem: boolean; permissions: string[] }
export interface UserManagementResponse {
  id: string; email: string; fullName: string; phone: string | null; isActive: boolean;
  roles: RoleSlug[]; lastLoginAt: string | null; createdAt: string;
}
export interface CreateUserRequest { email: string; password: string; fullName: string; phone?: string; roleIds: string[] }
export interface UpdateUserRequest { fullName?: string; phone?: string; roleIds?: string[] }

// ─── Reports ──────────────────────────────────────────────────────────────
export interface SalesReport {
  periodStart: string; periodEnd: string;
  totalSales: number; totalRevenue: number; totalGrossProfit: number;
  byBrand: { brand: string; units: number; revenue: number; grossProfit: number }[];
  byModel: { model: string; units: number; revenue: number; grossProfit: number }[];
  bySalesperson: { salespersonId: string | null; salespersonName: string | null; units: number; revenue: number }[];
  dailyRevenue: { date: string; units: number; revenue: number }[];
}
export interface ServicePerformanceReport {
  totalJobCards: number; completedJobCards: number; cancelledJobCards: number;
  totalServiceRevenue: number;
  byAdvisor: { advisorId: string | null; advisorName: string | null; jobCards: number; revenue: number }[];
  byTechnician: { technicianId: string | null; technicianName: string | null; jobCards: number; labourRevenue: number }[];
}
export interface CustomerAcquisitionReport {
  newCustomersThisMonth: number; totalCustomers: number;
  bySource: { source: string | null; count: number; percentage: number }[];
}

// ─── Uploads ──────────────────────────────────────────────────────────────
export interface UploadResponse { urls: string[] }

// ─── CMS (read-only) ──────────────────────────────────────────────────────
// export interface CmsPageResponse { id: string; slug: string; title: string; bodyHtml: string; seoTitle: string | null; seoDescription: string | null }

// ─── Website Management (public reads; managed by staff via /api/website/**) ──

export interface PublicWebsiteSettings {
  siteTitle: string;
  tagline: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  whatsapp: string | null;
  facebook: string | null;
  instagram: string | null;
  youtube: string | null;
  tiktok: string | null;
  sitePublished: boolean;
}

export interface PublicBanner {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string | null;
  ctaLabel: string | null;
  ctaView: string | null;
  sortOrder: number;
}

export interface PublicSection {
  id: string;
  key: string;
  title: string;
  body: string | null;
  imageUrl: string | null;
  ctaLabel: string | null;
  ctaView: string | null;
  sortOrder: number;
}

export interface WebsiteSpecRow { label: string; value: string }
export interface WebsiteFeatureItem { title: string; description: string }
export interface WebsiteColorOption { name: string; hex: string; image?: string }
export interface WebsiteGroupedSpecRow { group: string; label: string; value: string }
export interface WebsiteAttributeRow { name: string; value: string }

// ─── Public motorcycle catalogue (MotorcycleModel-based) ─────────────────

/** One variant summary nested under a model card. */
export interface PublicVariantSummary {
  id: string;
  name: string;
  color: string | null;
  colorHex: string | null;
  priceNpr: number | null;
  displayOrder: number;
}

/**
 * One published motorcycle model card.
 * id = model UUID; use slug for URL routing; variants are nested for
 * the color/price selector.
 */
export interface PublicMotorcycleCard {
  id: string;
  brand: string | null;
  model: string | null;
  slug: string;
  year: number | null;
  basePrice: number | null;      // lowest published variant price
  images: string[];
  highlights: string[];
  tagline: string | null;
  description: string | null;
  featured: boolean;
  variants: PublicVariantSummary[];
}

/** One variant with its full specifications (nested on detail page). */
export interface PublicSpecRow {
  key: string;
  value: string;
  unit: string | null;
  group: string;
  displayOrder: number;
}

export interface PublicVariantDetail {
  id: string;
  name: string;
  color: string | null;
  colorHex: string | null;
  priceNpr: number | null;
  displayOrder: number;
  specifications: PublicSpecRow[];
}

/**
 * Full model detail page — shared model content + nested published variants.
 * Variant selection (color/price/specs) is managed client-side.
 */
export interface PublicMotorcycleDetail {
  // Model identity
  id: string;
  brand: string | null;
  model: string | null;
  slug: string;
  year: number | null;
  category: string | null;
  displacement: number | null;
  warranty: string | null;
  // Shared editorial content
  description: string | null;
  tagline: string | null;
  heroImage: string | null;
  overview: string | null;
  images: string[];
  designGallery: string[];
  engineSpecs: WebsiteSpecRow[];
  features: WebsiteFeatureItem[];
  lifestyleImages: string[];
  techSpecs: WebsiteGroupedSpecRow[];
  highlights: string[];
  featured: boolean;
  // Variants with their own specs and color
  variants: PublicVariantDetail[];
}

/** One visible product (spare part / accessory) as shown publicly. */
export interface PublicProductCard {
  id: string;
  name: string;
  sku: string;
  itemType: 'SPARE_PART' | 'ACCESSORY';
  brand: string | null;
  categoryName: string | null;
  subcategoryName: string | null;
  price: number | null;
  basePrice: number | null;
  images: string[];
  description: string | null;
  inStock: boolean;
  warrantyMonths: number | null;
  featured: boolean;
}

/** Detail = card + the staff-curated Product Attributes table. */
export interface PublicProductDetail extends PublicProductCard {
  attributes: WebsiteAttributeRow[];
}

export interface PublicWebsiteHome {
  settings: PublicWebsiteSettings;
  banners: PublicBanner[];
  featuredMotorcycles: PublicMotorcycleCard[];
  featuredAccessories: PublicProductCard[];
  featuredSpareparts: PublicProductCard[];
  sections: PublicSection[];
}
