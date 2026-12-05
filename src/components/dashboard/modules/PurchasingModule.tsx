'use client';

// Purchasing module: purchase-order pipeline (draft → submitted → approved →
// ordered → received → closed) plus the supplier directory. All data comes
// from the Spring Boot backend via `src/lib/backend/services.ts` — no local
// data sources, no mock rows.

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  PackageCheck,
  PackagePlus,
  PackageSearch,
  Pencil,
  Plus,
  Search,
  Trash2,
  Truck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ApiError, type NormalizedPage } from '@/lib/backend/client';
import { inventoryService, purchaseOrderService, supplierService } from '@/lib/backend/services';
import type {
  CreatePurchaseOrderRequest,
  InventoryItemListResponse,
  PurchaseOrderItemResponse,
  PurchaseOrderListResponse,
  PurchaseOrderResponse,
  SupplierListResponse,
  SupplierResponse,
} from '@/lib/backend/types';
import { computedPaymentMeta, poStatusMeta } from '@/lib/backend/labels';
import { AdminEmpty, ConfirmButton, Field, InlineSpinner, MetaBadge, TableSkeleton } from '@/components/dashboard/shared';
import { formatDate, formatDateTime, formatNpr } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useApp } from '@/components/providers/AppProvider';

// ─── Constants & helpers ──────────────────────────────────────────────────

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 350;

/** Statuses offered in the toolbar filter (mirrors the backend lifecycle). */
const PO_STATUS_FILTERS = ['DRAFT', 'SUBMITTED', 'APPROVED', 'ORDERED', 'PARTIAL_RECEIVED', 'RECEIVED', 'CLOSED'] as const;

interface DraftPoItem {
  key: string;
  inventoryItemId: string;
  qty: string;
  unitCost: string;
}

interface SupplierForm {
  name: string;
  pan: string;
  phone: string;
  email: string;
  address: string;
  contactPerson: string;
  contactPhone: string;
  notes: string;
  isActive: boolean;
}

const EMPTY_SUPPLIER_FORM: SupplierForm = {
  name: '',
  pan: '',
  phone: '',
  email: '',
  address: '',
  contactPerson: '',
  contactPhone: '',
  notes: '',
  isActive: true,
};

function errMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return 'Something went wrong — please try again.';
}

function poItemLabel(item: PurchaseOrderItemResponse): string {
  const name = item.itemName ?? item.description ?? 'Custom line';
  return item.itemSku ? `${name} (${item.itemSku})` : name;
}

// ─── Small presentational pieces ──────────────────────────────────────────

function DetailField({ label, value, mono = false, wide = false }: { label: string; value: ReactNode; mono?: boolean; wide?: boolean }) {
  return (
    <div className={cn(wide && 'col-span-2')}>
      <p className="text-xs font-medium uppercase tracking-wide text-[#6f7578]">{label}</p>
      <p className={cn('mt-0.5 text-sm break-words text-[#1a1b1c]', mono && 'font-mono')}>{value}</p>
    </div>
  );
}

function ListState({ icon, title, hint, onRetry }: { icon: typeof PackageSearch; title: string; hint?: string; onRetry?: () => void }) {
  return (
    <div className="space-y-3">
      <AdminEmpty icon={icon} title={title} hint={hint} />
      {onRetry && (
        <div className="flex justify-center">
          <Button variant="outline" size="sm" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
}

function Pager({ page, totalPages, totalElements, onPage }: { page: number; totalPages: number; totalElements: number; onPage: (p: number) => void }) {
  const last = Math.max(totalPages, 1);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-[#6f7578]">
        <span className="font-mono">{totalElements}</span> {totalElements === 1 ? 'record' : 'records'} · page{' '}
        <span className="font-mono">{page + 1}</span> of <span className="font-mono">{last}</span>
      </p>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" disabled={page <= 0} onClick={() => onPage(page - 1)}>
          <ChevronLeft className="h-4 w-4" /> Previous
        </Button>
        <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => onPage(page + 1)}>
          Next <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// ─── Module ───────────────────────────────────────────────────────────────

export function PurchasingModule() {
  const { user } = useApp();
  const canManage = !!user && (user.roles.includes('ADMIN') || user.roles.includes('SERVICE'));

  // ── Purchase orders list ──
  const [orderStatus, setOrderStatus] = useState<string>('all');
  const [orderSupplierId, setOrderSupplierId] = useState<string>('all');
  const [orderSearchInput, setOrderSearchInput] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderPage, setOrderPage] = useState(0);
  const [orderRows, setOrderRows] = useState<NormalizedPage<PurchaseOrderListResponse> | null>(null);
  const [orderLoading, setOrderLoading] = useState(true);
  const [orderError, setOrderError] = useState<string | null>(null);

  // ── Suppliers list ──
  const [supplierSearchInput, setSupplierSearchInput] = useState('');
  const [supplierSearch, setSupplierSearch] = useState('');
  const [supplierPage, setSupplierPage] = useState(0);
  const [supplierRows, setSupplierRows] = useState<NormalizedPage<SupplierListResponse> | null>(null);
  const [supplierLoading, setSupplierLoading] = useState(true);
  const [supplierError, setSupplierError] = useState<string | null>(null);
  const [supplierOptions, setSupplierOptions] = useState<SupplierListResponse[]>([]);

  // ── Purchase-order detail sheet ──
  const [poDetailId, setPoDetailId] = useState<string | null>(null);
  const [poDetail, setPoDetail] = useState<PurchaseOrderResponse | null>(null);
  const [poDetailLoading, setPoDetailLoading] = useState(false);
  const [poDetailError, setPoDetailError] = useState<string | null>(null);
  const [poRefreshKey, setPoRefreshKey] = useState(0);
  const [detailAction, setDetailAction] = useState<string | null>(null);
  const [approveOpen, setApproveOpen] = useState(false);
  const [approveNotes, setApproveNotes] = useState('');
  const [approveBusy, setApproveBusy] = useState(false);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [receiveItemId, setReceiveItemId] = useState('');
  const [receiveQty, setReceiveQty] = useState('');
  const [receiveBusy, setReceiveBusy] = useState(false);

  // ── Create purchase-order dialog ──
  const [poCreateOpen, setPoCreateOpen] = useState(false);
  const [poSupplierId, setPoSupplierId] = useState('');
  const [poInvoiceNo, setPoInvoiceNo] = useState('');
  const [poExpected, setPoExpected] = useState('');
  const [poNotes, setPoNotes] = useState('');
  const [poItems, setPoItems] = useState<DraftPoItem[]>([]);
  const [poSaving, setPoSaving] = useState(false);
  const [inventoryOptions, setInventoryOptions] = useState<InventoryItemListResponse[]>([]);
  const [inventoryLoading, setInventoryLoading] = useState(false);
  const inventoryLoadedRef = useRef(false);
  const draftKeyRef = useRef(0);

  // ── Supplier detail sheet + create/edit dialog ──
  const [supDetailId, setSupDetailId] = useState<string | null>(null);
  const [supDetail, setSupDetail] = useState<SupplierResponse | null>(null);
  const [supDetailLoading, setSupDetailLoading] = useState(false);
  const [supDetailError, setSupDetailError] = useState<string | null>(null);
  const [supRefreshKey, setSupRefreshKey] = useState(0);
  const [supDialogOpen, setSupDialogOpen] = useState(false);
  const [supEditingId, setSupEditingId] = useState<string | null>(null);
  const [supForm, setSupForm] = useState<SupplierForm>(EMPTY_SUPPLIER_FORM);
  const [supSaving, setSupSaving] = useState(false);

  const nextDraftKey = () => {
    draftKeyRef.current += 1;
    return `draft-item-${draftKeyRef.current}`;
  };

  // ── Data loading ──

  const loadOrders = useCallback(async () => {
    setOrderLoading(true);
    setOrderError(null);
    try {
      const res = await purchaseOrderService.list({
        status: orderStatus === 'all' ? undefined : orderStatus,
        supplierId: orderSupplierId === 'all' ? undefined : orderSupplierId,
        search: orderSearch.trim() || undefined,
        page: orderPage,
        size: PAGE_SIZE,
      });
      setOrderRows(res);
    } catch (err: unknown) {
      setOrderError(errMessage(err));
    } finally {
      setOrderLoading(false);
    }
  }, [orderStatus, orderSupplierId, orderSearch, orderPage]);

  const loadSuppliers = useCallback(async () => {
    setSupplierLoading(true);
    setSupplierError(null);
    try {
      const res = await supplierService.list({
        search: supplierSearch.trim() || undefined,
        page: supplierPage,
        size: PAGE_SIZE,
      });
      setSupplierRows(res);
    } catch (err: unknown) {
      setSupplierError(errMessage(err));
    } finally {
      setSupplierLoading(false);
    }
  }, [supplierSearch, supplierPage]);

  const loadSupplierOptions = useCallback(async () => {
    try {
      const res = await supplierService.list({ page: 0, size: 50 });
      setSupplierOptions(res.content);
    } catch (err: unknown) {
      toast.error(errMessage(err));
    }
  }, []);

  const ensureInventoryOptions = useCallback(async () => {
    if (inventoryLoadedRef.current) return;
    inventoryLoadedRef.current = true;
    setInventoryLoading(true);
    try {
      const res = await inventoryService.list({ page: 0, size: 50 });
      setInventoryOptions(res.content);
    } catch (err: unknown) {
      inventoryLoadedRef.current = false;
      toast.error(errMessage(err));
    } finally {
      setInventoryLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    void loadSuppliers();
  }, [loadSuppliers]);

  useEffect(() => {
    void loadSupplierOptions();
  }, [loadSupplierOptions]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setOrderSearch(orderSearchInput.trim());
      setOrderPage(0);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [orderSearchInput]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setSupplierSearch(supplierSearchInput.trim());
      setSupplierPage(0);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [supplierSearchInput]);

  useEffect(() => {
    if (!poDetailId) return;
    let cancelled = false;
    setPoDetailLoading(true);
    setPoDetailError(null);
    setPoDetail(null);
    purchaseOrderService
      .get(poDetailId)
      .then((res) => {
        if (!cancelled) setPoDetail(res);
      })
      .catch((err: unknown) => {
        if (!cancelled) setPoDetailError(errMessage(err));
      })
      .finally(() => {
        if (!cancelled) setPoDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [poDetailId, poRefreshKey]);

  useEffect(() => {
    if (!supDetailId) return;
    let cancelled = false;
    setSupDetailLoading(true);
    setSupDetailError(null);
    setSupDetail(null);
    supplierService
      .get(supDetailId)
      .then((res) => {
        if (!cancelled) setSupDetail(res);
      })
      .catch((err: unknown) => {
        if (!cancelled) setSupDetailError(errMessage(err));
      })
      .finally(() => {
        if (!cancelled) setSupDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [supDetailId, supRefreshKey]);

  const bumpPoRefresh = () => setPoRefreshKey((k) => k + 1);

  // ── Purchase-order draft helpers ──

  const resetPoForm = () => {
    setPoSupplierId('');
    setPoInvoiceNo('');
    setPoExpected('');
    setPoNotes('');
    setPoItems([{ key: nextDraftKey(), inventoryItemId: '', qty: '1', unitCost: '' }]);
  };

  const openPoCreate = () => {
    resetPoForm();
    setPoCreateOpen(true);
    void ensureInventoryOptions();
    if (supplierOptions.length === 0) void loadSupplierOptions();
  };

  const updatePoItem = (key: string, patch: Partial<Omit<DraftPoItem, 'key'>>) => {
    setPoItems((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  const addPoItem = () => {
    setPoItems((rows) => [...rows, { key: nextDraftKey(), inventoryItemId: '', qty: '1', unitCost: '' }]);
  };

  const removePoItem = (key: string) => {
    setPoItems((rows) => (rows.length <= 1 ? rows : rows.filter((r) => r.key !== key)));
  };

  const suggestedUnitCost = (inventoryItemId: string): string => {
    const opt = inventoryOptions.find((o) => o.id === inventoryItemId);
    return opt && Number.isFinite(opt.costPrice) && opt.costPrice > 0 ? String(opt.costPrice) : '';
  };

  const submitCreatePo = async () => {
    if (!poSupplierId) {
      toast.error('Choose a supplier for this purchase order.');
      return;
    }
    const items: CreatePurchaseOrderRequest['items'] = [];
    for (const row of poItems) {
      if (!row.inventoryItemId) {
        toast.error('Every line needs an inventory item.');
        return;
      }
      const qty = Number(row.qty);
      const unitCost = Number(row.unitCost);
      if (!Number.isInteger(qty) || qty < 1) {
        toast.error('Quantity must be a whole number of at least 1.');
        return;
      }
      if (!Number.isFinite(unitCost) || unitCost < 0) {
        toast.error('Unit cost cannot be negative.');
        return;
      }
      items.push({ inventoryItemId: row.inventoryItemId, qty, unitCost });
    }
    if (items.length === 0) {
      toast.error('Add at least one item line.');
      return;
    }
    setPoSaving(true);
    try {
      const created = await purchaseOrderService.create({
        supplierId: poSupplierId,
        invoiceNo: poInvoiceNo.trim() || undefined,
        expectedDelivery: poExpected || undefined,
        notes: poNotes.trim() || undefined,
        items,
      });
      toast.success(`Purchase order ${created.poNo} created.`);
      setPoCreateOpen(false);
      setOrderPage(0);
      void loadOrders();
    } catch (err: unknown) {
      toast.error(errMessage(err));
    } finally {
      setPoSaving(false);
    }
  };

  // ── Purchase-order detail + lifecycle ──

  const openPoDetail = (id: string) => {
    setApproveOpen(false);
    setReceiveOpen(false);
    setDetailAction(null);
    setPoDetailId(id);
  };

  const runDetailAction = async (name: string, run: () => Promise<unknown>, successMsg: string) => {
    setDetailAction(name);
    try {
      await run();
      toast.success(successMsg);
      setApproveOpen(false);
      setReceiveOpen(false);
      bumpPoRefresh();
      void loadOrders();
    } catch (err: unknown) {
      toast.error(errMessage(err));
    } finally {
      setDetailAction(null);
    }
  };

  const submitApprove = () => {
    if (!poDetail) return;
    const notes = approveNotes.trim();
    setApproveBusy(true);
    void runDetailAction(
      'approve',
      () => purchaseOrderService.approve(poDetail.id, notes || undefined),
      `Purchase order ${poDetail.poNo} approved.`,
    ).finally(() => setApproveBusy(false));
  };

  const pendingItems = poDetail ? poDetail.items.filter((it) => it.qtyReceived < it.qty) : [];

  const openReceiveDialog = () => {
    if (!poDetail) return;
    if (pendingItems.length === 0) {
      toast.error('No pending items — everything on this order is already received.');
      return;
    }
    setReceiveItemId(pendingItems[0].id);
    setReceiveQty(String(pendingItems[0].qty - pendingItems[0].qtyReceived));
    setReceiveOpen(true);
  };

  const handleReceiveItemChange = (poItemId: string) => {
    setReceiveItemId(poItemId);
    const item = poDetail?.items.find((it) => it.id === poItemId);
    if (item) setReceiveQty(String(item.qty - item.qtyReceived));
  };

  const submitReceive = () => {
    if (!poDetail) return;
    const item = poDetail.items.find((it) => it.id === receiveItemId);
    if (!item) {
      toast.error('Choose an item to receive.');
      return;
    }
    const remaining = item.qty - item.qtyReceived;
    const qty = Number(receiveQty);
    if (!Number.isInteger(qty) || qty < 1 || qty > remaining) {
      toast.error(`Received quantity must be a whole number between 1 and ${remaining}.`);
      return;
    }
    setReceiveBusy(true);
    void runDetailAction(
      'receive',
      () => purchaseOrderService.receive(poDetail.id, { poItemId: item.id, qtyReceived: qty }),
      `Recorded ${qty} × ${poItemLabel(item)} as received.`,
    ).finally(() => setReceiveBusy(false));
  };

  // ── Supplier dialog helpers ──

  const openSupplierCreate = () => {
    setSupEditingId(null);
    setSupForm(EMPTY_SUPPLIER_FORM);
    setSupDialogOpen(true);
  };

  const openSupplierEdit = (supplier: SupplierResponse) => {
    setSupEditingId(supplier.id);
    setSupForm({
      name: supplier.name,
      pan: supplier.pan ?? '',
      phone: supplier.phone ?? '',
      email: supplier.email ?? '',
      address: supplier.address ?? '',
      contactPerson: supplier.contactPerson ?? '',
      contactPhone: supplier.contactPhone ?? '',
      notes: supplier.notes ?? '',
      isActive: supplier.isActive,
    });
    setSupDialogOpen(true);
  };

  const submitSupplier = async () => {
    if (!supForm.name.trim()) {
      toast.error('Supplier name is required.');
      return;
    }
    if (!supForm.phone.trim()) {
      toast.error('Phone number is required.');
      return;
    }
    const base = {
      name: supForm.name.trim(),
      phone: supForm.phone.trim(),
      pan: supForm.pan.trim() || undefined,
      email: supForm.email.trim() || undefined,
      address: supForm.address.trim() || undefined,
      contactPerson: supForm.contactPerson.trim() || undefined,
      contactPhone: supForm.contactPhone.trim() || undefined,
      notes: supForm.notes.trim() || undefined,
    };
    setSupSaving(true);
    try {
      if (supEditingId) {
        await supplierService.update(supEditingId, { ...base, isActive: supForm.isActive });
        toast.success('Supplier updated.');
        if (supDetailId) setSupRefreshKey((k) => k + 1);
      } else {
        await supplierService.create(base);
        toast.success('Supplier added.');
      }
      setSupDialogOpen(false);
      setSupplierPage(0);
      void loadSuppliers();
      void loadSupplierOptions();
    } catch (err: unknown) {
      toast.error(errMessage(err));
    } finally {
      setSupSaving(false);
    }
  };

  // ── Derived render flags ──

  const hasOrderFilters = orderStatus !== 'all' || orderSupplierId !== 'all' || orderSearch !== '';
  const po = poDetail;
  const showApprove = po !== null && (po.status === 'DRAFT' || po.status === 'SUBMITTED');
  const showOrder = po !== null && po.status === 'APPROVED';
  const showReceive = po !== null && (po.status === 'ORDERED' || po.status === 'PARTIAL_RECEIVED');
  const showClose = po !== null && po.status === 'RECEIVED';
  const receiveItem = po?.items.find((it) => it.id === receiveItemId) ?? null;
  const receiveRemaining = receiveItem ? receiveItem.qty - receiveItem.qtyReceived : 0;

  return (
    <Tabs defaultValue="orders" className="gap-4">
      <TabsList>
        <TabsTrigger value="orders">Purchase orders</TabsTrigger>
        <TabsTrigger value="suppliers">Suppliers</TabsTrigger>
      </TabsList>

      {/* ─── TAB A — Purchase orders ─── */}
      <TabsContent value="orders" className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={orderStatus}
            onValueChange={(v) => {
              setOrderStatus(v);
              setOrderPage(0);
            }}
          >
            <SelectTrigger className="w-[180px]" aria-label="Filter by status">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {PO_STATUS_FILTERS.map((s) => (
                <SelectItem key={s} value={s}>
                  {poStatusMeta(s).label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={orderSupplierId}
            onValueChange={(v) => {
              setOrderSupplierId(v);
              setOrderPage(0);
            }}
          >
            <SelectTrigger className="w-[200px]" aria-label="Filter by supplier">
              <SelectValue placeholder="Supplier" />
            </SelectTrigger>
            <SelectContent className="max-h-64">
              <SelectItem value="all">All suppliers</SelectItem>
              {supplierOptions.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-[#6f7578]" />
            <Input
              value={orderSearchInput}
              onChange={(e) => setOrderSearchInput(e.target.value)}
              placeholder="Search PO, invoice or supplier…"
              aria-label="Search purchase orders"
              className="pl-8"
            />
          </div>

          <div className="ms-auto">
            <Button onClick={openPoCreate}>
              <PackagePlus className="h-4 w-4" /> New purchase order
            </Button>
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-[#b8c8cf] bg-white shadow-sm">
          {orderLoading ? (
            <div className="p-4">
              <TableSkeleton rows={6} />
            </div>
          ) : orderError ? (
            <div className="p-4">
              <ListState icon={AlertTriangle} title="Couldn't load purchase orders" hint={orderError} onRetry={() => void loadOrders()} />
            </div>
          ) : orderRows && orderRows.content.length === 0 ? (
            <div className="p-4">
              <ListState
                icon={PackageSearch}
                title="No purchase orders found"
                hint={
                  hasOrderFilters
                    ? 'Try clearing the filters or the search term.'
                    : 'Create your first purchase order to start tracking supplier deliveries.'
                }
              />
            </div>
          ) : orderRows ? (
            <Table>
              <TableHeader>
                <TableRow className="border-[#b8c8cf] bg-black/[0.03] hover:bg-black/[0.03]">
                  <TableHead className="text-xs font-semibold tracking-wide text-[#6f7578] uppercase">PO no</TableHead>
                  <TableHead className="text-xs font-semibold tracking-wide text-[#6f7578] uppercase">Supplier</TableHead>
                  <TableHead className="text-xs font-semibold tracking-wide text-[#6f7578] uppercase">Invoice no</TableHead>
                  <TableHead className="text-right text-xs font-semibold tracking-wide text-[#6f7578] uppercase">Items</TableHead>
                  <TableHead className="text-right text-xs font-semibold tracking-wide text-[#6f7578] uppercase">Grand total</TableHead>
                  <TableHead className="text-xs font-semibold tracking-wide text-[#6f7578] uppercase">Payment</TableHead>
                  <TableHead className="text-xs font-semibold tracking-wide text-[#6f7578] uppercase">Status</TableHead>
                  <TableHead className="text-xs font-semibold tracking-wide text-[#6f7578] uppercase">PO date</TableHead>
                  <TableHead className="text-right text-xs font-semibold tracking-wide text-[#6f7578] uppercase">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orderRows.content.map((row) => (
                  <TableRow key={row.id} className="border-[#b8c8cf]">
                    <TableCell className="font-mono text-sm font-medium text-[#1a1b1c]">{row.poNo}</TableCell>
                    <TableCell className="max-w-[180px] truncate text-sm text-[#1a1b1c]">{row.supplierName}</TableCell>
                    <TableCell className="text-sm text-[#6f7578]">{row.invoiceNo ?? '—'}</TableCell>
                    <TableCell className="text-right font-mono text-sm text-[#1a1b1c]">{row.itemCount}</TableCell>
                    <TableCell className="text-right font-mono text-sm text-[#1a1b1c]">{formatNpr(row.grandTotal)}</TableCell>
                    <TableCell>
                      <MetaBadge {...computedPaymentMeta(row.paymentStatus)} />
                    </TableCell>
                    <TableCell>
                      <MetaBadge {...poStatusMeta(row.status)} />
                    </TableCell>
                    <TableCell className="text-sm text-[#6f7578]">{formatDate(row.poDate)}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" onClick={() => openPoDetail(row.id)}>
                        Open details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : null}
        </div>

        {orderRows && !orderLoading && !orderError && orderRows.content.length > 0 && (
          <Pager page={orderRows.page} totalPages={orderRows.totalPages} totalElements={orderRows.totalElements} onPage={setOrderPage} />
        )}
      </TabsContent>

      {/* ─── TAB B — Suppliers ─── */}
      <TabsContent value="suppliers" className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-[#6f7578]" />
            <Input
              value={supplierSearchInput}
              onChange={(e) => setSupplierSearchInput(e.target.value)}
              placeholder="Search suppliers…"
              aria-label="Search suppliers"
              className="pl-8"
            />
          </div>
          <div className="ms-auto">
            <Button onClick={openSupplierCreate}>
              <Plus className="h-4 w-4" /> Add supplier
            </Button>
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-[#b8c8cf] bg-white shadow-sm">
          {supplierLoading ? (
            <div className="p-4">
              <TableSkeleton rows={6} />
            </div>
          ) : supplierError ? (
            <div className="p-4">
              <ListState icon={AlertTriangle} title="Couldn't load suppliers" hint={supplierError} onRetry={() => void loadSuppliers()} />
            </div>
          ) : supplierRows && supplierRows.content.length === 0 ? (
            <div className="p-4">
              <ListState
                icon={Building2}
                title="No suppliers found"
                hint={
                  supplierSearch
                    ? 'Try a different search term.'
                    : 'Add a supplier to start raising purchase orders for parts and accessories.'
                }
              />
            </div>
          ) : supplierRows ? (
            <Table>
              <TableHeader>
                <TableRow className="border-[#b8c8cf] bg-black/[0.03] hover:bg-black/[0.03]">
                  <TableHead className="text-xs font-semibold tracking-wide text-[#6f7578] uppercase">Name</TableHead>
                  <TableHead className="text-xs font-semibold tracking-wide text-[#6f7578] uppercase">Contact person</TableHead>
                  <TableHead className="text-xs font-semibold tracking-wide text-[#6f7578] uppercase">Phone</TableHead>
                  <TableHead className="text-xs font-semibold tracking-wide text-[#6f7578] uppercase">Email</TableHead>
                  <TableHead className="text-right text-xs font-semibold tracking-wide text-[#6f7578] uppercase">Purchases</TableHead>
                  <TableHead className="text-xs font-semibold tracking-wide text-[#6f7578] uppercase">Active</TableHead>
                  <TableHead className="text-xs font-semibold tracking-wide text-[#6f7578] uppercase">Created</TableHead>
                  <TableHead className="text-right text-xs font-semibold tracking-wide text-[#6f7578] uppercase">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {supplierRows.content.map((row) => (
                  <TableRow key={row.id} className="border-[#b8c8cf]">
                    <TableCell className="max-w-[200px] truncate text-sm font-medium text-[#1a1b1c]">{row.name}</TableCell>
                    <TableCell className="text-sm text-[#6f7578]">{row.contactPerson ?? '—'}</TableCell>
                    <TableCell className="font-mono text-sm text-[#1a1b1c]">{row.phone ?? '—'}</TableCell>
                    <TableCell className="max-w-[200px] truncate text-sm text-[#6f7578]">{row.email ?? '—'}</TableCell>
                    <TableCell className="text-right font-mono text-sm text-[#1a1b1c]">{row.purchaseCount}</TableCell>
                    <TableCell>
                      {row.isActive ? <MetaBadge label="Active" tone="ok" /> : <MetaBadge label="Inactive" tone="neutral" />}
                    </TableCell>
                    <TableCell className="text-sm text-[#6f7578]">{formatDate(row.createdAt)}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSupDetailId(row.id);
                        }}
                      >
                        Open details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : null}
        </div>

        {supplierRows && !supplierLoading && !supplierError && supplierRows.content.length > 0 && (
          <Pager
            page={supplierRows.page}
            totalPages={supplierRows.totalPages}
            totalElements={supplierRows.totalElements}
            onPage={setSupplierPage}
          />
        )}
      </TabsContent>

      {/* ─── Create purchase-order dialog ─── */}
      <Dialog
        open={poCreateOpen}
        onOpenChange={(open) => {
          if (!open) setPoCreateOpen(false);
        }}
      >
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-[#1a1b1c]">New purchase order</DialogTitle>
            <DialogDescription>
              Pick a supplier, add inventory lines and submit — the order starts in Draft until it is approved.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Supplier"
              required
              hint={supplierOptions.length === 0 ? 'No suppliers yet — add one in the Suppliers tab first.' : undefined}
            >
              <Select value={poSupplierId} onValueChange={setPoSupplierId}>
                <SelectTrigger className="w-full" aria-label="Supplier">
                  <SelectValue placeholder="Select supplier" />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  {supplierOptions.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Invoice no">
              <Input value={poInvoiceNo} onChange={(e) => setPoInvoiceNo(e.target.value)} placeholder="e.g. INV-2090-0091" />
            </Field>
            <Field label="Expected delivery">
              <Input type="date" value={poExpected} onChange={(e) => setPoExpected(e.target.value)} aria-label="Expected delivery" />
            </Field>
            <Field label="Notes" className="sm:col-span-2">
              <Textarea rows={2} value={poNotes} onChange={(e) => setPoNotes(e.target.value)} placeholder="Delivery instructions, payment terms…" />
            </Field>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-[#1a1b1c]">
                Items <span className="ml-0.5 text-[#92453e]">*</span>
              </p>
              <Button type="button" variant="outline" size="sm" onClick={addPoItem}>
                <Plus className="h-4 w-4" /> Add item
              </Button>
            </div>
            <div className="space-y-2">
              {poItems.map((row, idx) => (
                <div key={row.key} className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_5rem_7rem_auto] sm:items-center">
                  <Select
                    value={row.inventoryItemId}
                    onValueChange={(v) => updatePoItem(row.key, { inventoryItemId: v, unitCost: row.unitCost === '' ? suggestedUnitCost(v) : row.unitCost })}
                  >
                    <SelectTrigger className="w-full" aria-label={`Line ${idx + 1} inventory item`}>
                      <SelectValue placeholder="Select inventory item" />
                    </SelectTrigger>
                    <SelectContent className="max-h-64">
                      {inventoryOptions.map((opt) => (
                        <SelectItem key={opt.id} value={opt.id}>
                          {opt.name} ({opt.sku})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    type="number"
                    min={1}
                    step={1}
                    value={row.qty}
                    onChange={(e) => updatePoItem(row.key, { qty: e.target.value })}
                    placeholder="Qty"
                    aria-label={`Line ${idx + 1} quantity`}
                  />
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={row.unitCost}
                    onChange={(e) => updatePoItem(row.key, { unitCost: e.target.value })}
                    placeholder="Unit cost"
                    aria-label={`Line ${idx + 1} unit cost`}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-[#92453e] hover:text-[#92453e]"
                    onClick={() => removePoItem(row.key)}
                    disabled={poItems.length <= 1}
                    aria-label={`Remove line ${idx + 1}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
            {inventoryLoading && (
              <p className="flex items-center gap-2 text-xs text-[#6f7578]">
                <InlineSpinner /> Loading inventory items…
              </p>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setPoCreateOpen(false)} disabled={poSaving}>
              Cancel
            </Button>
            <Button onClick={() => void submitCreatePo()} disabled={poSaving}>
              {poSaving ? <InlineSpinner /> : <PackagePlus className="h-4 w-4" />} Create purchase order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Purchase-order detail sheet ─── */}
      <Sheet
        open={poDetailId !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPoDetailId(null);
            setPoDetail(null);
          }
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetTitle className="sr-only">Purchase order details</SheetTitle>
          {poDetailLoading ? (
            <div className="flex h-full items-center justify-center text-[#6f7578]">
              <InlineSpinner className="h-6 w-6" />
            </div>
          ) : poDetailError ? (
            <div className="p-4">
              <ListState
                icon={AlertTriangle}
                title="Couldn't load this purchase order"
                hint={poDetailError}
                onRetry={() => bumpPoRefresh()}
              />
            </div>
          ) : po ? (
            <div>
              <SheetHeader className="border-b border-[#b8c8cf] pb-4">
                <SheetDescription className="sr-only">Purchase order details and lifecycle actions</SheetDescription>
                <div className="flex flex-wrap items-center gap-2">
                  <SheetTitle className="font-serif text-xl text-[#1a1b1c]">{po.poNo}</SheetTitle>
                  <MetaBadge {...poStatusMeta(po.status)} />
                  <MetaBadge {...computedPaymentMeta(po.paymentStatus)} />
                </div>
                <p className="text-sm text-[#6f7578]">{po.supplierName}</p>
              </SheetHeader>

              <div className="space-y-4 px-4 pb-8">
                {canManage && (showApprove || showOrder || showReceive || showClose) && (
                  <div className="flex flex-wrap items-center gap-2 pt-4">
                    {showApprove && (
                      <Button size="sm" onClick={() => { setApproveNotes(''); setApproveOpen(true); }} disabled={detailAction !== null}>
                        <CheckCircle2 className="h-4 w-4" /> Approve
                      </Button>
                    )}
                    {showOrder && (
                      <ConfirmButton
                        title="Send order to supplier?"
                        description={`This marks ${po.poNo} as ordered with ${po.supplierName}. Goods receipting becomes available afterwards.`}
                        confirmLabel="Confirm order"
                        destructive={false}
                        trigger={
                          <Button size="sm" disabled={detailAction !== null}>
                            <Truck className="h-4 w-4" /> Send order
                          </Button>
                        }
                        onConfirm={() =>
                          runDetailAction('order', () => purchaseOrderService.order(po.id), `Purchase order ${po.poNo} marked as ordered.`)
                        }
                      />
                    )}
                    {showReceive && (
                      <Button size="sm" onClick={openReceiveDialog} disabled={detailAction !== null}>
                        <PackageCheck className="h-4 w-4" /> Receive goods
                      </Button>
                    )}
                    {showClose && (
                      <ConfirmButton
                        title="Close this purchase order?"
                        description="Closing finalises the order — no further goods receipting is possible afterwards."
                        confirmLabel="Close order"
                        destructive={false}
                        trigger={
                          <Button size="sm" disabled={detailAction !== null}>
                            <Lock className="h-4 w-4" /> Close
                          </Button>
                        }
                        onConfirm={() => runDetailAction('close', () => purchaseOrderService.close(po.id), `Purchase order ${po.poNo} closed.`)}
                      />
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-lg border border-[#b8c8cf] bg-white p-4">
                  <DetailField label="Supplier" value={po.supplierName} />
                  <DetailField label="PO date" value={formatDate(po.poDate)} />
                  <DetailField label="Expected delivery" value={formatDate(po.expectedDelivery)} />
                  <DetailField label="Ordered at" value={formatDateTime(po.orderedAt)} />
                  <DetailField label="Received at" value={formatDateTime(po.receivedAt)} />
                  <DetailField label="Closed at" value={formatDateTime(po.closedAt)} />
                  <DetailField label="Created by" value={po.createdByName ?? '—'} />
                  <DetailField label="Subtotal" value={formatNpr(po.subtotal)} mono />
                  <DetailField label="Tax amount" value={formatNpr(po.taxAmount)} mono />
                  <DetailField label="Paid amount" value={formatNpr(po.paidAmount)} mono />
                  <DetailField label="Grand total" value={formatNpr(po.grandTotal)} mono />
                  {po.notes && <DetailField label="Notes" value={po.notes} wide />}
                </div>

                <div>
                  <p className="mb-2 text-sm font-medium text-[#1a1b1c]">
                    Items <span className="font-mono text-xs text-[#6f7578]">({po.items.length})</span>
                  </p>
                  <div className="overflow-hidden rounded-lg border border-[#b8c8cf]">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-[#b8c8cf] bg-black/[0.03] hover:bg-black/[0.03]">
                          <TableHead className="text-xs font-semibold tracking-wide text-[#6f7578] uppercase">Item</TableHead>
                          <TableHead className="text-right text-xs font-semibold tracking-wide text-[#6f7578] uppercase">Qty</TableHead>
                          <TableHead className="text-right text-xs font-semibold tracking-wide text-[#6f7578] uppercase">Received</TableHead>
                          <TableHead className="text-right text-xs font-semibold tracking-wide text-[#6f7578] uppercase">Unit cost</TableHead>
                          <TableHead className="text-right text-xs font-semibold tracking-wide text-[#6f7578] uppercase">Line total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {po.items.map((item) => {
                          const pct = item.qty > 0 ? Math.min(100, Math.round((item.qtyReceived / item.qty) * 100)) : 0;
                          return (
                            <TableRow key={item.id} className="border-[#b8c8cf]">
                              <TableCell className="max-w-[220px]">
                                <p className="truncate text-sm font-medium text-[#1a1b1c]">{poItemLabel(item)}</p>
                                {item.supplierPartNo && (
                                  <p className="font-mono text-xs text-[#6f7578]">Part no {item.supplierPartNo}</p>
                                )}
                              </TableCell>
                              <TableCell className="text-right font-mono text-sm text-[#1a1b1c]">{item.qty}</TableCell>
                              <TableCell className="text-right">
                                <div className="flex flex-col items-end gap-1">
                                  <span className="font-mono text-sm text-[#1a1b1c]">
                                    {item.qtyReceived}/{item.qty}
                                  </span>
                                  <span className="h-1.5 w-16 overflow-hidden rounded-full bg-black/10">
                                    <span
                                      className="block h-full rounded-full"
                                      style={{ width: `${pct}%`, backgroundColor: pct >= 100 ? '#46875c' : '#a18347' }}
                                    />
                                  </span>
                                </div>
                              </TableCell>
                              <TableCell className="text-right font-mono text-sm text-[#1a1b1c]">{formatNpr(item.unitCost)}</TableCell>
                              <TableCell className="text-right font-mono text-sm text-[#1a1b1c]">{formatNpr(item.lineTotal)}</TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      {/* ─── Approve dialog ─── */}
      <Dialog open={approveOpen} onOpenChange={setApproveOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-[#1a1b1c]">Approve purchase order</DialogTitle>
            <DialogDescription>Attach an optional note to the approval record.</DialogDescription>
          </DialogHeader>
          <Textarea rows={3} value={approveNotes} onChange={(e) => setApproveNotes(e.target.value)} placeholder="Notes (optional)" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveOpen(false)} disabled={approveBusy}>
              Cancel
            </Button>
            <Button onClick={submitApprove} disabled={approveBusy}>
              {approveBusy ? <InlineSpinner /> : <CheckCircle2 className="h-4 w-4" />} Approve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Receive-goods dialog ─── */}
      <Dialog open={receiveOpen} onOpenChange={setReceiveOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-[#1a1b1c]">Receive goods</DialogTitle>
            <DialogDescription>Record how many units arrived for one pending item at a time.</DialogDescription>
          </DialogHeader>
          {pendingItems.length === 0 ? (
            <p className="text-sm text-[#6f7578]">No pending items on this order.</p>
          ) : (
            <div className="space-y-3">
              <Field label="Item" required>
                <Select value={receiveItemId} onValueChange={handleReceiveItemChange}>
                  <SelectTrigger className="w-full" aria-label="Pending item">
                    <SelectValue placeholder="Select pending item" />
                  </SelectTrigger>
                  <SelectContent className="max-h-64">
                    {pendingItems.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {poItemLabel(item)} · {item.qtyReceived}/{item.qty} received
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field
                label="Quantity received"
                required
                hint={receiveItem ? `${receiveRemaining} of ${receiveItem.qty} still outstanding.` : undefined}
              >
                <Input
                  type="number"
                  min={1}
                  max={receiveRemaining || undefined}
                  step={1}
                  value={receiveQty}
                  onChange={(e) => setReceiveQty(e.target.value)}
                  aria-label="Quantity received"
                />
              </Field>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setReceiveOpen(false)} disabled={receiveBusy}>
              Cancel
            </Button>
            <Button onClick={submitReceive} disabled={receiveBusy || pendingItems.length === 0}>
              {receiveBusy ? <InlineSpinner /> : <PackageCheck className="h-4 w-4" />} Record receipt
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Supplier detail sheet ─── */}
      <Sheet
        open={supDetailId !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSupDetailId(null);
            setSupDetail(null);
          }
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          <SheetTitle className="sr-only">Supplier details</SheetTitle>
          {supDetailLoading ? (
            <div className="flex h-full items-center justify-center text-[#6f7578]">
              <InlineSpinner className="h-6 w-6" />
            </div>
          ) : supDetailError ? (
            <div className="p-4">
              <ListState icon={AlertTriangle} title="Couldn't load this supplier" hint={supDetailError} onRetry={() => setSupRefreshKey((k) => k + 1)} />
            </div>
          ) : supDetail ? (
            <div>
              <SheetHeader className="border-b border-[#b8c8cf] pb-4">
                <SheetDescription className="sr-only">Supplier details</SheetDescription>
                <div className="flex flex-wrap items-center gap-2">
                  <SheetTitle className="font-serif text-xl text-[#1a1b1c]">{supDetail.name}</SheetTitle>
                  {supDetail.isActive ? <MetaBadge label="Active" tone="ok" /> : <MetaBadge label="Inactive" tone="neutral" />}
                </div>
                {canManage && (
                  <div className="pt-2">
                    <Button size="sm" variant="outline" onClick={() => openSupplierEdit(supDetail)}>
                      <Pencil className="h-4 w-4" /> Edit
                    </Button>
                  </div>
                )}
              </SheetHeader>
              <div className="px-4 pb-8 pt-4">
                <div className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-lg border border-[#b8c8cf] bg-white p-4">
                  <DetailField label="PAN" value={supDetail.pan ?? '—'} mono />
                  <DetailField label="Phone" value={supDetail.phone ?? '—'} mono />
                  <DetailField label="Email" value={supDetail.email ?? '—'} />
                  <DetailField label="Contact person" value={supDetail.contactPerson ?? '—'} />
                  <DetailField label="Contact phone" value={supDetail.contactPhone ?? '—'} mono />
                  <DetailField label="Created" value={formatDateTime(supDetail.createdAt)} />
                  {supDetail.address && <DetailField label="Address" value={supDetail.address} wide />}
                  {supDetail.notes && <DetailField label="Notes" value={supDetail.notes} wide />}
                </div>
              </div>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      {/* ─── Create / edit supplier dialog ─── */}
      <Dialog
        open={supDialogOpen}
        onOpenChange={(open) => {
          if (!open) setSupDialogOpen(false);
        }}
      >
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif text-[#1a1b1c]">{supEditingId ? 'Edit supplier' : 'Add supplier'}</DialogTitle>
            <DialogDescription>
              {supEditingId ? 'Update the supplier record and contact details.' : 'Register a new supplier for parts and accessories purchasing.'}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name" required>
              <Input
                value={supForm.name}
                onChange={(e) => setSupForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Himalayan Parts Traders"
              />
            </Field>
            <Field label="PAN">
              <Input value={supForm.pan} onChange={(e) => setSupForm((f) => ({ ...f, pan: e.target.value }))} placeholder="PAN number" />
            </Field>
            <Field label="Phone" required>
              <Input type="tel" value={supForm.phone} onChange={(e) => setSupForm((f) => ({ ...f, phone: e.target.value }))} placeholder="98XXXXXXXX" />
            </Field>
            <Field label="Email">
              <Input type="email" value={supForm.email} onChange={(e) => setSupForm((f) => ({ ...f, email: e.target.value }))} placeholder="name@company.com" />
            </Field>
            <Field label="Address" className="sm:col-span-2">
              <Input value={supForm.address} onChange={(e) => setSupForm((f) => ({ ...f, address: e.target.value }))} placeholder="Street, city" />
            </Field>
            <Field label="Contact person">
              <Input
                value={supForm.contactPerson}
                onChange={(e) => setSupForm((f) => ({ ...f, contactPerson: e.target.value }))}
                placeholder="Sales contact"
              />
            </Field>
            <Field label="Contact phone">
              <Input
                type="tel"
                value={supForm.contactPhone}
                onChange={(e) => setSupForm((f) => ({ ...f, contactPhone: e.target.value }))}
                placeholder="Direct line"
              />
            </Field>
            <Field label="Notes" className="sm:col-span-2">
              <Textarea rows={2} value={supForm.notes} onChange={(e) => setSupForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Payment terms, lead times…" />
            </Field>
            {supEditingId !== null && (
              <div className="flex items-center justify-between rounded-md border border-[#b8c8cf] px-3 py-2.5 sm:col-span-2">
                <div>
                  <p className="text-sm font-medium text-[#1a1b1c]">Active</p>
                  <p className="text-xs text-[#6f7578]">Inactive suppliers stay on file but are excluded from new orders.</p>
                </div>
                <Switch checked={supForm.isActive} onCheckedChange={(v) => setSupForm((f) => ({ ...f, isActive: v }))} aria-label="Supplier active" />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSupDialogOpen(false)} disabled={supSaving}>
              Cancel
            </Button>
            <Button onClick={() => void submitSupplier()} disabled={supSaving}>
              {supSaving ? <InlineSpinner /> : <Plus className="h-4 w-4" />} {supEditingId ? 'Save changes' : 'Add supplier'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Tabs>
  );
}
