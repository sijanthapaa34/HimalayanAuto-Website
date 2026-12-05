/**
 * Typed service layer for the HimalayanAuto Spring Boot backend.
 * One function per endpoint — paths, methods, params and payloads mirror
 * the controllers exactly (see /home/z/HimalayanAuto/src/main/java/.../controller).
 */

import { backendDelete, backendGet, backendPatch, backendPost, backendPut, normalizePage, type NormalizedPage } from './client';
import type {
  AdvanceJobCardStatusRequest,
  AddJobCardLabourRequest,
  AddJobCardPartRequest,
  AnyPage,
  AssignInquiryRequest,
  CreateInventoryVariantsRequest,
  CreateJobCardRequest,
  CreateMotorcycleRequest,
  CreatePurchaseOrderRequest,
  CreateSaleRequest,
  CreateSupplierRequest,
  CustomerAcquisitionReport,
  CustomerResponse,
  DashboardPayload,
  InquiryResponse,
  InquirySummary,
  InventoryItemResponse,
  InventoryItemListResponse,
  JobCardResponse,
  JobCardSummaryResponse,
  LoginResponse,
  LowStockAlert,
  MotorcycleListResponse,
  MotorcycleResponse,
  PosCheckoutRequest,
  PosCheckoutResponse,
  PublicInquiryRequest,
  PublicInventoryItem,
  PublicModelDetail,
  PublicMotorcycle,
  PublicTestRideRequest,
  PurchaseOrderListResponse,
  PurchaseOrderResponse,
  RecordPaymentRequest,
  ReserveMotorcycleRequest,
  RoleResponse,
  SaleResponse,
  SaleSummary,
  SalesReport,
  ServicePerformanceReport,
  StockAdjustmentRequest,
  StockMovementCreateRequest,
  StockMovementResponse,
  SupplierListResponse,
  SupplierResponse,
  TestRideResponse,
  UpdateInquiryRequest,
  UpdateInventoryItemRequest,
  UpdateJobCardRequest,
  UpdateMotorcycleRequest,
  UpdatePricingRequest,
  UpdateSupplierRequest,
  UpdateTestRideRequest,
  UserManagementResponse,
  UserManagementSummary,
  UserResponse,
} from './types';

// Re-exported for form payload typing.
export interface ChangePasswordPayload { currentPassword: string; newPassword: string }
export interface LoginPayload { email: string; password: string }
export interface CreateUserPayload { email: string; password: string; fullName: string; phone?: string; roleIds: string[] }
export interface UpdateUserPayload { fullName?: string; phone?: string; roleIds?: string[] }

// ─── Auth ─────────────────────────────────────────────────────────────────
export const authService = {
  login: (payload: LoginPayload) => backendPost<LoginResponse>('/api/auth/login', payload, undefined),
  me: () => backendGet<UserResponse>('/api/auth/me'),
  changePassword: (payload: ChangePasswordPayload) => backendPost<void>('/api/auth/change-password', payload),
};

// ─── Dashboard & statistics ───────────────────────────────────────────────
export const dashboardService = {
  get: () => backendGet<DashboardPayload>('/api/dashboard'),
};

// ─── Motorcycles (staff) ──────────────────────────────────────────────────
export interface MotorcycleFilters {
  status?: string; variantId?: string; brand?: string; search?: string;
  forJobCard?: boolean; page?: number; size?: number;
}
export const motorcycleService = {
  list: async (f: MotorcycleFilters = {}): Promise<NormalizedPage<MotorcycleListResponse>> => {
    const raw = await backendGet<AnyPage<MotorcycleListResponse>>('/api/motorcycles', { ...f });
    return normalizePage(raw);
  },
  get: (id: string) => backendGet<MotorcycleResponse>(`/api/motorcycles/${id}`),
  brands: () => backendGet<Record<string, string>>('/api/motorcycles/brands'),
  create: (body: CreateMotorcycleRequest) => backendPost<MotorcycleResponse>('/api/motorcycles', body),
  update: (id: string, body: UpdateMotorcycleRequest) => backendPut<MotorcycleResponse>(`/api/motorcycles/${id}`, body),
  updateSellPrice: (id: string, body: { sellPrice: number; reason?: string }) =>
    backendPatch<MotorcycleResponse>(`/api/motorcycles/${id}/sell-price`, body),
  updateStatus: (id: string, body: { newStatus: string; reason?: string }) =>
    backendPatch<MotorcycleResponse>(`/api/motorcycles/${id}/status`, body),
  reserve: (id: string, body: ReserveMotorcycleRequest) => backendPost<MotorcycleResponse>(`/api/motorcycles/${id}/reserve`, body),
  releaseReservation: (id: string, reason?: string) =>
    backendDelete<MotorcycleResponse>(`/api/motorcycles/${id}/reservation`, { reason }),
  remove: (id: string) => backendDelete<void>(`/api/motorcycles/${id}`),
};

// ─── Inventory ────────────────────────────────────────────────────────────
export interface InventoryFilters {
  itemType?: string; category?: string; subcategory?: string; brand?: string; supplierId?: string;
  search?: string; lowStockOnly?: boolean; inStockOnly?: boolean; outOfStockOnly?: boolean;
  page?: number; size?: number;
}
export const inventoryService = {
  list: async (f: InventoryFilters = {}): Promise<NormalizedPage<InventoryItemListResponse>> => {
    const raw = await backendGet<AnyPage<InventoryItemListResponse>>('/api/inventory', { ...f });
    return normalizePage(raw);
  },
  get: (id: string) => backendGet<InventoryItemResponse>(`/api/inventory/${id}`),
  brands: (itemType: string) => backendGet<Record<string, string>>('/api/inventory/brands', { itemType }),
  categories: (itemType: string) => backendGet<Record<string, string>>('/api/inventory/categories', { itemType }),
  subcategories: (categorySlug: string, itemType: string) =>
    backendGet<Record<string, string>>(`/api/inventory/categories/${categorySlug}/subcategories`, { itemType }),
  lowStock: () => backendGet<LowStockAlert[]>('/api/inventory/low-stock'),
  create: (body: CreateInventoryVariantsRequest) => backendPost<InventoryItemResponse[]>('/api/inventory', body),
  update: (id: string, body: UpdateInventoryItemRequest) => backendPut<InventoryItemResponse>(`/api/inventory/${id}`, body),
  adjustStock: (id: string, body: StockAdjustmentRequest) => backendPatch<InventoryItemResponse>(`/api/inventory/${id}/stock`, body),
  updatePricing: (id: string, body: UpdatePricingRequest) => backendPatch<InventoryItemResponse>(`/api/inventory/${id}/pricing`, body),
  updateCostPrice: (id: string, body: { costPrice: number; reason?: string }) =>
    backendPatch<InventoryItemResponse>(`/api/inventory/${id}/cost-price`, body),
  remove: (id: string) => backendDelete<void>(`/api/inventory/${id}`),
};

export const movementService = {
  list: async (f: { type?: string; search?: string; page?: number; size?: number } = {}): Promise<NormalizedPage<StockMovementResponse>> => {
    const raw = await backendGet<AnyPage<StockMovementResponse>>('/api/stock-movements', { ...f });
    return normalizePage(raw);
  },
  byItem: (itemId: string) => backendGet<StockMovementResponse[]>(`/api/stock-movements/item/${itemId}`),
  create: (body: StockMovementCreateRequest) => backendPost<StockMovementResponse>('/api/stock-movements', body),
};

// ─── Purchasing ───────────────────────────────────────────────────────────
export const purchaseOrderService = {
  list: async (f: { supplierId?: string; status?: string; search?: string; page?: number; size?: number } = {}): Promise<NormalizedPage<PurchaseOrderListResponse>> => {
    const raw = await backendGet<AnyPage<PurchaseOrderListResponse>>('/api/purchase-orders', { ...f });
    return normalizePage(raw);
  },
  get: (id: string) => backendGet<PurchaseOrderResponse>(`/api/purchase-orders/${id}`),
  create: (body: CreatePurchaseOrderRequest) => backendPost<PurchaseOrderResponse>('/api/purchase-orders', body),
  approve: (id: string, notes?: string) => backendPost<PurchaseOrderResponse>(`/api/purchase-orders/${id}/approve`, { notes }),
  order: (id: string) => backendPost<PurchaseOrderResponse>(`/api/purchase-orders/${id}/order`),
  receive: (id: string, body: { poItemId: string; qtyReceived: number }) =>
    backendPost<PurchaseOrderResponse>(`/api/purchase-orders/${id}/receive`, body),
  close: (id: string) => backendPost<PurchaseOrderResponse>(`/api/purchase-orders/${id}/close`),
};

export const supplierService = {
  list: async (f: { search?: string; page?: number; size?: number } = {}): Promise<NormalizedPage<SupplierListResponse>> => {
    const raw = await backendGet<AnyPage<SupplierListResponse>>('/api/suppliers', { ...f });
    return normalizePage(raw);
  },
  get: (id: string) => backendGet<SupplierResponse>(`/api/suppliers/${id}`),
  create: (body: CreateSupplierRequest) => backendPost<SupplierResponse>('/api/suppliers', body),
  update: (id: string, body: UpdateSupplierRequest) => backendPut<SupplierResponse>(`/api/suppliers/${id}`, body),
};

// ─── Sales ────────────────────────────────────────────────────────────────
export interface SaleFilters {
  status?: string; paymentStatus?: string; type?: string; search?: string;
  start?: string; end?: string; page?: number; size?: number;
}
export const saleService = {
  list: async (f: SaleFilters = {}): Promise<NormalizedPage<SaleSummary>> => {
    const raw = await backendGet<AnyPage<SaleSummary>>('/api/sales', { ...f });
    return normalizePage(raw);
  },
  get: (id: string) => backendGet<SaleResponse>(`/api/sales/${id}`),
  create: (body: CreateSaleRequest) => backendPost<SaleResponse>('/api/sales', body),
  checkout: (body: PosCheckoutRequest) => backendPost<PosCheckoutResponse>('/api/sales/checkout', body),
  addItem: (id: string, body: CreateSaleRequest['items'][number]) => backendPost<SaleResponse>(`/api/sales/${id}/items`, body),
  removeItem: (saleId: string, itemId: string) => backendDelete<SaleResponse>(`/api/sales/${saleId}/items/${itemId}`),
  finalize: (id: string) => backendPost<SaleResponse>(`/api/sales/${id}/finalize`),
  changeStatus: (id: string, body: { status: string; reason?: string }) => backendPatch<SaleResponse>(`/api/sales/${id}/status`, body),
  cancel: (id: string, reason: string) => backendPost<SaleResponse>(`/api/sales/${id}/cancel`, undefined, { reason }),
};

export const paymentService = {
  list: async (f: { method?: string; from?: string; to?: string; page?: number; size?: number } = {}): Promise<NormalizedPage<import('./types').PaymentListItem>> => {
    const raw = await backendGet<AnyPage<import('./types').PaymentListItem>>('/api/payments', { ...f });
    return normalizePage(raw);
  },
  recordForSale: (saleId: string, body: RecordPaymentRequest) => backendPost<import('./types').PaymentResponse>(`/api/payments/sale/${saleId}`, body),
  changeStatus: (id: string, body: { status: string; reason?: string }) => backendPatch<import('./types').PaymentResponse>(`/api/payments/${id}/status`, body),
};

// ─── Customers ────────────────────────────────────────────────────────────
export const customerService = {
  list: async (f: { search?: string; page?: number; size?: number } = {}): Promise<NormalizedPage<CustomerResponse>> => {
    const raw = await backendGet<AnyPage<CustomerResponse>>('/api/customers', { ...f });
    return normalizePage(raw);
  },
  get: (id: string) => backendGet<CustomerResponse>(`/api/customers/${id}`),
  create: (body: import('./types').CreateCustomerRequest) => backendPost<CustomerResponse>('/api/customers', body),
  update: (id: string, body: import('./types').UpdateCustomerRequest) => backendPut<CustomerResponse>(`/api/customers/${id}`, body),
  remove: (id: string) => backendDelete<void>(`/api/customers/${id}`),
};

// ─── Service workshop ─────────────────────────────────────────────────────
export interface JobCardFilters {
  customer?: string; technician?: string; technicianId?: string; status?: string;
  jobCardNo?: string; regNo?: string; search?: string; from?: string; to?: string;
  page?: number; size?: number; sort?: string;
}
export const jobCardService = {
  list: async (f: JobCardFilters = {}): Promise<NormalizedPage<JobCardSummaryResponse>> => {
    const raw = await backendGet<AnyPage<JobCardSummaryResponse>>('/api/job-cards', { ...f });
    return normalizePage(raw);
  },
  get: (id: string) => backendGet<JobCardResponse>(`/api/job-cards/${id}`),
  create: (body: CreateJobCardRequest) => backendPost<JobCardResponse>('/api/job-cards', body),
  update: (id: string, body: UpdateJobCardRequest) => backendPut<JobCardResponse>(`/api/job-cards/${id}`, body),
  advanceStatus: (id: string, body: AdvanceJobCardStatusRequest) => backendPatch<JobCardResponse>(`/api/job-cards/${id}/status`, body),
  addPart: (id: string, body: AddJobCardPartRequest) => backendPost<JobCardResponse>(`/api/job-cards/${id}/parts`, body),
  addLabour: (id: string, body: AddJobCardLabourRequest) => backendPost<JobCardResponse>(`/api/job-cards/${id}/labours`, body),
  finalize: (id: string, notes?: string) => backendPost<JobCardResponse>(`/api/job-cards/${id}/finalize`, { notes }),
};

export const technicianService = {
  list: async (f: { q?: string; page?: number; size?: number } = {}): Promise<NormalizedPage<import('./types').TechnicianResponse>> => {
    const raw = await backendGet<AnyPage<import('./types').TechnicianResponse>>('/api/technicians', { ...f });
    return normalizePage(raw);
  },
  create: (body: { fullName: string; phone?: string }) => backendPost<import('./types').TechnicianResponse>('/api/technicians', body),
  remove: (id: string) => backendDelete<void>(`/api/technicians/${id}`),
};

// ─── CRM ──────────────────────────────────────────────────────────────────
export const inquiryService = {
  list: async (f: { assignedTo?: string; status?: string; page?: number; size?: number } = {}): Promise<NormalizedPage<InquiryResponse>> => {
    const raw = await backendGet<AnyPage<InquiryResponse>>('/api/inquiries', { ...f });
    return normalizePage(raw);
  },
  pendingFollowUps: () => backendGet<InquirySummary[]>('/api/inquiries/pending-follow-ups'),
  get: (id: string) => backendGet<InquiryResponse>(`/api/inquiries/${id}`),
  update: (id: string, body: UpdateInquiryRequest) => backendPut<InquiryResponse>(`/api/inquiries/${id}`, body),
  assign: (id: string, body: AssignInquiryRequest) => backendPatch<InquiryResponse>(`/api/inquiries/${id}/assign`, body),
};

export const testRideService = {
  list: async (f: { salespersonId?: string; status?: string; start: string; end: string }) => {
    const raw = await backendGet<TestRideResponse[]>('/api/test-rides', { ...f });
    return Array.isArray(raw) ? raw : [];
  },
  get: (id: string) => backendGet<TestRideResponse>(`/api/test-rides/${id}`),
  update: (id: string, body: UpdateTestRideRequest) => backendPut<TestRideResponse>(`/api/test-rides/${id}`, body),
};

// ─── Team (ADMIN) ─────────────────────────────────────────────────────────
export const userService = {
  list: () => backendGet<UserManagementSummary[]>('/api/users'),
  roles: () => backendGet<RoleResponse[]>('/api/users/roles'),
  get: (id: string) => backendGet<UserManagementResponse>(`/api/users/${id}`),
  create: (body: CreateUserPayload) => backendPost<UserManagementResponse>('/api/users', body),
  update: (id: string, body: UpdateUserPayload) => backendPut<UserManagementResponse>(`/api/users/${id}`, body),
  deactivate: (id: string) => backendDelete<void>(`/api/users/${id}`),
  activate: (id: string) => backendPost<void>(`/api/users/${id}/activate`),
};

// ─── Reports ──────────────────────────────────────────────────────────────
export const reportService = {
  sales: (start: string, end: string) => backendGet<SalesReport>('/api/reports/sales', { start, end }),
  servicePerformance: (start: string, end: string) =>
    backendGet<ServicePerformanceReport>('/api/reports/service-performance', { start, end }),
  customerAcquisition: () => backendGet<CustomerAcquisitionReport>('/api/reports/customer-acquisition'),
};

// ─── Public API (no auth) ─────────────────────────────────────────────────
export const publicService = {
  motorcycles: () => backendGet<PublicMotorcycle[]>('/api/public/motorcycles', undefined),
  modelDetail: (slug: string) => backendGet<PublicModelDetail>(`/api/public/motorcycles/${slug}`),
  inventory: (type?: string) => backendGet<PublicInventoryItem[]>('/api/public/inventory', { type }),
  accessories: () => backendGet<PublicInventoryItem[]>('/api/public/accessories'),
  spares: () => backendGet<PublicInventoryItem[]>('/api/public/spares'),
  createInquiry: (body: PublicInquiryRequest) => backendPost<InquiryResponse>('/api/public/inquiries', body, undefined),
  createTestRide: (body: PublicTestRideRequest) => backendPost<TestRideResponse>('/api/public/test-rides', body, undefined),
};

// Re-export types used by components.
export type {
  CustomerResponse, DashboardPayload, InquiryResponse, InventoryItemResponse, InventoryItemListResponse,
  JobCardResponse, JobCardSummaryResponse, LoginResponse, LowStockAlert, MotorcycleListResponse,
  MotorcycleResponse, PosCheckoutResponse, PublicInventoryItem, PublicModelDetail, PublicMotorcycle,
  PurchaseOrderListResponse, PurchaseOrderResponse, RoleResponse, SaleResponse, SaleSummary, SalesReport,
  ServicePerformanceReport, StockMovementResponse, SupplierListResponse, SupplierResponse, TestRideResponse,
  TechnicianResponse, UpdateInquiryRequest, UpdateInventoryItemRequest, UpdateJobCardRequest,
  UpdateMotorcycleRequest, UpdateTestRideRequest, UserManagementResponse, UserManagementSummary, UserResponse,
} from './types';
export type { CreateCustomerRequest, UpdateCustomerRequest, CreateSupplierRequest, UpdateSupplierRequest,
  RecordPaymentRequest, CreateSaleItemRequest, PaymentListItem, PaymentResponse, SaleItemResponse,
  MotorcycleEventResponse, DashboardLowStockItem, ComputedPaymentStatus } from './types';
