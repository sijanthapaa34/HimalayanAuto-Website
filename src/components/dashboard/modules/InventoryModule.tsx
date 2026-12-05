'use client';

// Parts & accessories stock manager: kind/search/category filters, low-stock
// alerts banner, variant-aware product creation, and a per-item detail sheet
// with stock adjustment, pricing, edit, delete and movement history.
// All data comes from the Spring backend via inventoryService / movementService
// / supplierService — no local business data.

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  Coins,
  History,
  MoreHorizontal,
  PackageSearch,
  Pencil,
  Plus,
  Search,
  Tags,
  Trash2,
  TriangleAlert,
  Warehouse,
} from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '@/components/providers/AppProvider';
import {
  AdminEmpty,
  AdminSection,
  ConfirmButton,
  Field,
  InlineSpinner,
  MetaBadge,
  TableSkeleton,
} from '@/components/dashboard/shared';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { ApiError } from '@/lib/backend/client';
import { humanize, itemTypeLabel, movementMeta, stockBucketMeta } from '@/lib/backend/labels';
import { inventoryService, movementService, supplierService } from '@/lib/backend/services';
import type {
  CreateInventoryVariantsRequest,
  InventoryItemListResponse,
  InventoryItemResponse,
  InventoryItemType,
  InventoryVariantRequest,
  LowStockAlert,
  StockMovementResponse,
  SupplierListResponse,
  UpdateInventoryItemRequest,
} from '@/lib/backend/types';
import { formatDateTime, formatNpr } from '@/lib/format';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 10;
const MAX_LIST = 100;

// ─── Small helpers ────────────────────────────────────────────────────────

function useDebounced(value: string, delay = 350): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

/** Parses a non-negative number; `null` when empty or invalid. */
function parseNumber(raw: string): number | null {
  const t = raw.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function parseInteger(raw: string): number | null {
  const n = parseNumber(raw);
  return n !== null && Number.isInteger(n) ? n : null;
}

function qtyTone(qty: number, minStock: number): string {
  if (qty === 0) return 'text-[#92453e]';
  if (qty <= minStock) return 'text-[#a18347]';
  return 'text-[#1a1b1c]';
}

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md border border-[#92453e]/30 bg-[#92453e]/10 px-3 py-2 text-sm text-[#7a3932]">
      {message}
    </p>
  );
}

function DetailField({ label, children, mono = false, wide = false }: { label: string; children: ReactNode; mono?: boolean; wide?: boolean }) {
  return (
    <div className={cn('rounded-md border border-[#b8c8cf] bg-white px-3 py-2', wide && 'col-span-full')}>
      <p className="text-[11px] font-medium uppercase tracking-wide text-[#6f7578]">{label}</p>
      <p className={cn('mt-0.5 break-words text-sm text-[#1a1b1c]', mono && 'font-mono')}>{children}</p>
    </div>
  );
}

function MiniField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] font-medium text-[#6f7578]">{label}</span>
      {children}
    </label>
  );
}

// ─── Create product with variants ─────────────────────────────────────────

interface VariantDraft {
  color: string;
  colorHex: string;
  size: string;
  initialQuantity: string;
  costPrice: string;
  sellingPrice: string;
  minPrice: string;
}

const emptyVariant = (): VariantDraft => ({
  color: '',
  colorHex: '#3681a6',
  size: '',
  initialQuantity: '',
  costPrice: '',
  sellingPrice: '',
  minPrice: '',
});

function CreateProductDialog({
  open,
  defaultItemType,
  onClose,
  onCreated,
}: {
  open: boolean;
  defaultItemType: '' | InventoryItemType;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [itemType, setItemType] = useState<InventoryItemType>('SPARE_PART');
  const [brandName, setBrandName] = useState('');
  const [productName, setProductName] = useState('');
  const [skuPrefix, setSkuPrefix] = useState('');
  const [categories, setCategories] = useState<Record<string, string>>({});
  const [categorySlug, setCategorySlug] = useState('');
  const [subcategories, setSubcategories] = useState<Record<string, string>>({});
  const [subcategorySlug, setSubcategorySlug] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [suppliers, setSuppliers] = useState<SupplierListResponse[]>([]);
  const [minStock, setMinStock] = useState('5');
  const [maxStock, setMaxStock] = useState('');
  const [location, setLocation] = useState('');
  const [warrantyMonths, setWarrantyMonths] = useState('');
  const [description, setDescription] = useState('');
  const [variants, setVariants] = useState<VariantDraft[]>([emptyVariant()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset the whole form each time the dialog opens.
  useEffect(() => {
    if (!open) return;
    setItemType(defaultItemType || 'SPARE_PART');
    setBrandName('');
    setProductName('');
    setSkuPrefix('');
    setCategorySlug('');
    setSubcategorySlug('');
    setSupplierId('');
    setMinStock('5');
    setMaxStock('');
    setLocation('');
    setWarrantyMonths('');
    setDescription('');
    setVariants([emptyVariant()]);
    setError(null);
  }, [open, defaultItemType]);

  // Categories follow the chosen item type; subcategories follow the category.
  useEffect(() => {
    if (!open) return;
    let alive = true;
    setError(null);
    inventoryService
      .categories(itemType)
      .then((res) => { if (alive) setCategories(res ?? {}); })
      .catch(() => { if (alive) setCategories({}); });
    return () => { alive = false; };
  }, [open, itemType]);

  useEffect(() => {
    if (!open || !categorySlug) {
      setSubcategories({});
      return;
    }
    let alive = true;
    inventoryService
      .subcategories(categorySlug, itemType)
      .then((res) => { if (alive) setSubcategories(res ?? {}); })
      .catch(() => { if (alive) setSubcategories({}); });
    return () => { alive = false; };
  }, [open, categorySlug, itemType]);

  // Optional default supplier list (only active suppliers).
  useEffect(() => {
    if (!open) return;
    let alive = true;
    supplierService
      .list({ size: MAX_LIST })
      .then((res) => { if (alive) setSuppliers(res.content.filter((s) => s.isActive)); })
      .catch(() => { if (alive) setSuppliers([]); });
    return () => { alive = false; };
  }, [open]);

  function updateVariant(idx: number, patch: Partial<VariantDraft>) {
    setVariants((vs) => vs.map((v, i) => (i === idx ? { ...v, ...patch } : v)));
  }

  function removeVariant(idx: number) {
    setVariants((vs) => (vs.length <= 1 ? vs : vs.filter((_, i) => i !== idx)));
  }

  async function submit() {
    setError(null);
    if (!brandName.trim()) { setError('Brand name is required.'); return; }
    if (!productName.trim()) { setError('Product name is required.'); return; }
    const prefix = skuPrefix.trim().toUpperCase();
    if (!prefix) { setError('SKU prefix is required.'); return; }
    if (!categorySlug) { setError('Choose a category.'); return; }
    if (!subcategorySlug) { setError('Choose a subcategory — the backend requires one.'); return; }
    if (variants.length === 0) { setError('Add at least one variant.'); return; }

    const minStockNum = parseInteger(minStock);
    if (minStock !== '' && minStockNum === null) { setError('Minimum stock must be a whole number ≥ 0.'); return; }
    const maxStockNum = parseInteger(maxStock);
    if (maxStock !== '' && maxStockNum === null) { setError('Maximum stock must be a whole number ≥ 0.'); return; }
    const warrantyNum = parseInteger(warrantyMonths);
    if (warrantyMonths !== '' && warrantyNum === null) { setError('Warranty months must be a whole number ≥ 0.'); return; }

    const cleanVariants: InventoryVariantRequest[] = [];
    for (let i = 0; i < variants.length; i++) {
      const v = variants[i];
      const label = `Variant ${i + 1}`;
      if (!v.color.trim()) { setError(`${label}: color is required.`); return; }
      const qty = parseInteger(v.initialQuantity);
      if (qty === null) { setError(`${label}: initial quantity must be a whole number ≥ 0.`); return; }
      const cost = parseNumber(v.costPrice);
      if (cost === null) { setError(`${label}: cost price must be a number ≥ 0.`); return; }
      const sell = parseNumber(v.sellingPrice);
      if (sell === null) { setError(`${label}: selling price must be a number ≥ 0.`); return; }
      let minP = cost;
      if (v.minPrice.trim() !== '') {
        minP = parseNumber(v.minPrice) ?? -1;
        if (minP < 0) { setError(`${label}: minimum price must be a number ≥ 0.`); return; }
      }
      cleanVariants.push({
        color: v.color.trim(),
        colorHex: v.colorHex || undefined,
        size: v.size.trim() || undefined,
        initialQuantity: qty,
        costPrice: cost,
        sellingPrice: sell,
        minPrice: minP,
      });
    }

    const body: CreateInventoryVariantsRequest = {
      brand: { name: brandName.trim() },
      category: { itemType, slug: categorySlug },
      subcategory: { slug: subcategorySlug },
      product: {
        name: productName.trim(),
        skuPrefix: prefix,
        minStock: minStockNum ?? 0,
        maxStock: maxStockNum ?? undefined,
        location: location.trim() || undefined,
        warrantyMonths: warrantyNum ?? undefined,
        description: description.trim() || undefined,
        isPublished: true,
        defaultSupplierId: supplierId || undefined,
      },
      variants: cleanVariants,
    };

    setBusy(true);
    try {
      const created = await inventoryService.create(body);
      toast.success(`Product created (${created.length} variant${created.length === 1 ? '' : 's'})`);
      onClose();
      onCreated();
    } catch (e) {
      setError(e instanceof ApiError ? `${e.code}: ${e.message}` : 'Could not create the product — try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o && !busy) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[920px]">
        <DialogHeader>
          <DialogTitle className="font-serif text-lg">New product with variants</DialogTitle>
          <DialogDescription>
            One product, many variants — each variant gets its own SKU, price and opening stock.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Brand name" required>
              <Input value={brandName} onChange={(e) => setBrandName(e.target.value)} placeholder="e.g. Vega" />
            </Field>
            <Field label="Product name" required>
              <Input value={productName} onChange={(e) => setProductName(e.target.value)} placeholder="Chain sprocket kit" />
            </Field>
            <Field label="SKU prefix" required hint="Uppercase — variants become PREFIX-COLOR[-SIZE].">
              <Input
                value={skuPrefix}
                onChange={(e) => setSkuPrefix(e.target.value.toUpperCase())}
                placeholder="CHN-SPK"
                className="font-mono uppercase"
              />
            </Field>
            <Field label="Item type" required>
              <Select
                value={itemType}
                onValueChange={(v) => {
                  setItemType(v as InventoryItemType);
                  setCategorySlug('');
                  setSubcategorySlug('');
                }}
              >
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="SPARE_PART">Spare part</SelectItem>
                  <SelectItem value="ACCESSORY">Accessory</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Category" required>
              <Select
                value={categorySlug}
                onValueChange={(v) => { setCategorySlug(v); setSubcategorySlug(''); }}
              >
                <SelectTrigger className="w-full"><SelectValue placeholder="Select category" /></SelectTrigger>
                <SelectContent>
                  {Object.entries(categories).length === 0 ? (
                    <SelectItem value="__empty" disabled>No categories available</SelectItem>
                  ) : (
                    Object.entries(categories).map(([slug, label]) => (
                      <SelectItem key={slug} value={slug}>{label || humanize(slug)}</SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Subcategory" required hint="Required by the backend.">
              <Select value={subcategorySlug} onValueChange={setSubcategorySlug}>
                <SelectTrigger className="w-full"><SelectValue placeholder={categorySlug ? 'Select subcategory' : 'Pick a category first'} /></SelectTrigger>
                <SelectContent>
                  {Object.entries(subcategories).length === 0 ? (
                    <SelectItem value="__empty" disabled>No subcategories available</SelectItem>
                  ) : (
                    Object.entries(subcategories).map(([slug, label]) => (
                      <SelectItem key={slug} value={slug}>{label || humanize(slug)}</SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Default supplier" hint="Optional — used by purchasing.">
              <Select value={supplierId || 'NONE'} onValueChange={(v) => setSupplierId(v === 'NONE' ? '' : v)}>
                <SelectTrigger className="w-full"><SelectValue placeholder="None" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">None</SelectItem>
                  {suppliers.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Min stock" hint="Low-stock alerts fire at or below this.">
              <Input type="number" min={0} value={minStock} onChange={(e) => setMinStock(e.target.value)} className="font-mono" />
            </Field>
            <Field label="Max stock" hint="Optional.">
              <Input type="number" min={0} value={maxStock} onChange={(e) => setMaxStock(e.target.value)} className="font-mono" />
            </Field>
            <Field label="Location" hint="Rack / shelf code.">
              <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="A-12" />
            </Field>
            <Field label="Warranty (months)" hint="Optional.">
              <Input type="number" min={0} value={warrantyMonths} onChange={(e) => setWarrantyMonths(e.target.value)} className="font-mono" />
            </Field>
            <Field label="Description" className="sm:col-span-3">
              <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short description shown on the storefront…" />
            </Field>
          </div>

          <div className="space-y-2 rounded-lg border border-[#b8c8cf] bg-[#eff0f1]/60 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-[#1a1b1c]">Variants ({variants.length})</p>
                <p className="text-xs text-[#7d6436]">
                  SKU per variant: <span className="font-mono">PREFIX-COLOR</span> — with a size it becomes{' '}
                  <span className="font-mono">PREFIX-COLOR-SIZE</span>.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setVariants((vs) => [...vs, emptyVariant()])}
                className="border-[#b8c8cf] text-[#334650]"
              >
                <Plus className="h-4 w-4" aria-hidden /> Add variant
              </Button>
            </div>
            {variants.map((v, i) => (
              <div key={i} className="rounded-md border border-[#b8c8cf] bg-white p-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#6f7578]">Variant {i + 1}</p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-[#92453e] hover:bg-[#92453e]/10"
                    onClick={() => removeVariant(i)}
                    disabled={variants.length <= 1}
                    aria-label={`Remove variant ${i + 1}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  </Button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                  <MiniField label="Color *">
                    <Input value={v.color} onChange={(e) => updateVariant(i, { color: e.target.value })} placeholder="Matte black" />
                  </MiniField>
                  <MiniField label="Hex">
                    <Input type="color" value={v.colorHex} onChange={(e) => updateVariant(i, { colorHex: e.target.value })} className="h-9 p-1" />
                  </MiniField>
                  <MiniField label="Size">
                    <Input value={v.size} onChange={(e) => updateVariant(i, { size: e.target.value })} placeholder="—" />
                  </MiniField>
                  <MiniField label="Initial qty *">
                    <Input type="number" min={0} value={v.initialQuantity} onChange={(e) => updateVariant(i, { initialQuantity: e.target.value })} className="font-mono" placeholder="0" />
                  </MiniField>
                  <MiniField label="Cost price *">
                    <Input type="number" min={0} value={v.costPrice} onChange={(e) => updateVariant(i, { costPrice: e.target.value })} className="font-mono" placeholder="0" />
                  </MiniField>
                  <MiniField label="Selling price *">
                    <Input type="number" min={0} value={v.sellingPrice} onChange={(e) => updateVariant(i, { sellingPrice: e.target.value })} className="font-mono" placeholder="0" />
                  </MiniField>
                  <MiniField label="Min price">
                    <Input type="number" min={0} value={v.minPrice} onChange={(e) => updateVariant(i, { minPrice: e.target.value })} className="font-mono" placeholder="cost" />
                  </MiniField>
                </div>
              </div>
            ))}
          </div>

          <FormError message={error} />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy} className="border-[#b8c8cf] text-[#334650]">
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={busy} className="bg-[#3681a6] text-white hover:bg-[#2b6a8a]">
            {busy && <InlineSpinner className="mr-1" />} Create product
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Stock adjustment ─────────────────────────────────────────────────────

function StockAdjustDialog({ item, onDone }: { item: InventoryItemResponse; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [qty, setQty] = useState('');
  const [location, setLocation] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setQty(String(item.qtyOnHand));
    setLocation(item.location ?? '');
    setReason('');
    setError(null);
  }, [open, item]);

  async function submit() {
    setError(null);
    const parsed = parseInteger(qty);
    if (parsed === null) { setError('New quantity on hand must be a whole number ≥ 0.'); return; }
    if (!reason.trim()) { setError('Reason is required for the stock ledger.'); return; }
    if (reason.trim().length > 100) { setError('Reason must be 100 characters or fewer.'); return; }
    setBusy(true);
    try {
      await inventoryService.adjustStock(item.id, {
        qtyOnHand: parsed,
        location: location.trim() || undefined,
        reason: reason.trim(),
      });
      toast.success('Stock adjusted');
      setOpen(false);
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? `${e.code}: ${e.message}` : 'Could not adjust stock — try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !busy) setOpen(false); }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="border-[#b8c8cf] text-[#334650]">
          <Warehouse className="h-4 w-4" aria-hidden /> Adjust stock
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="font-serif text-lg">Adjust stock</DialogTitle>
          <DialogDescription>
            Set the absolute new count for <span className="font-mono">{item.sku}</span> (currently {item.qtyOnHand}).
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Field label="New quantity on hand" required hint="Absolute count, not a delta — a ledger movement is written.">
            <Input type="number" min={0} value={qty} onChange={(e) => setQty(e.target.value)} className="font-mono" />
          </Field>
          <Field label="Location" hint="Optionally move the stock to another rack.">
            <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder={item.location ?? 'A-12'} />
          </Field>
          <Field label="Reason" required hint="Required · max 100 characters.">
            <Input value={reason} maxLength={100} onChange={(e) => setReason(e.target.value)} placeholder="Cycle count correction" />
          </Field>
          <FormError message={error} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={busy} className="border-[#b8c8cf] text-[#334650]">Cancel</Button>
          <Button onClick={() => void submit()} disabled={busy} className="bg-[#3681a6] text-white hover:bg-[#2b6a8a]">
            {busy && <InlineSpinner className="mr-1" />} Save adjustment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Pricing ──────────────────────────────────────────────────────────────

function PricingDialog({ item, onDone }: { item: InventoryItemResponse; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [sellingPrice, setSellingPrice] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSellingPrice(String(item.sellingPrice));
    setMinPrice(item.minPrice !== null ? String(item.minPrice) : '');
    setReason('');
    setError(null);
  }, [open, item]);

  async function submit() {
    setError(null);
    const sell = parseNumber(sellingPrice);
    if (sell === null) { setError('Selling price must be a number ≥ 0.'); return; }
    let minP: number | undefined;
    if (minPrice.trim() !== '') {
      minP = parseNumber(minPrice) ?? -1;
      if (minP < 0) { setError('Minimum price must be a number ≥ 0.'); return; }
    }
    setBusy(true);
    try {
      await inventoryService.updatePricing(item.id, {
        sellingPrice: sell,
        minPrice: minP,
        reason: reason.trim() || undefined,
      });
      toast.success('Pricing updated');
      setOpen(false);
      onDone();
    } catch (e) {
      // Backend rejects sellingPrice < minPrice and minPrice < costPrice — surface it.
      setError(e instanceof ApiError ? `${e.code}: ${e.message}` : 'Could not update pricing — try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !busy) setOpen(false); }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="border-[#b8c8cf] text-[#334650]">
          <Tags className="h-4 w-4" aria-hidden /> Pricing
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="font-serif text-lg">Update pricing</DialogTitle>
          <DialogDescription>
            Cost price {formatNpr(item.costPrice)} — selling cannot go below the floor, and the floor cannot go below cost.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Field label="Selling price (NPR)" required>
            <Input type="number" min={0} value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} className="font-mono" />
          </Field>
          <Field label="Minimum price (NPR)" hint="Discount floor — leave blank to keep the current one.">
            <Input type="number" min={0} value={minPrice} onChange={(e) => setMinPrice(e.target.value)} className="font-mono" />
          </Field>
          <Field label="Reason" hint="Optional note for the audit trail.">
            <Input value={reason} maxLength={100} onChange={(e) => setReason(e.target.value)} placeholder="Season price revision" />
          </Field>
          <FormError message={error} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={busy} className="border-[#b8c8cf] text-[#334650]">Cancel</Button>
          <Button onClick={() => void submit()} disabled={busy} className="bg-[#3681a6] text-white hover:bg-[#2b6a8a]">
            {busy && <InlineSpinner className="mr-1" />} Save pricing
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Cost price (ADMIN only) ──────────────────────────────────────────────

function CostPriceDialog({ item, onDone }: { item: InventoryItemResponse; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [costPrice, setCostPrice] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCostPrice(String(item.costPrice));
    setReason('');
    setError(null);
  }, [open, item]);

  async function submit() {
    setError(null);
    const cost = parseNumber(costPrice);
    if (cost === null) { setError('Cost price must be a number ≥ 0.'); return; }
    if (!reason.trim()) { setError('Reason is required for cost changes.'); return; }
    setBusy(true);
    try {
      await inventoryService.updateCostPrice(item.id, { costPrice: cost, reason: reason.trim() });
      toast.success('Cost price updated');
      setOpen(false);
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? `${e.code}: ${e.message}` : 'Could not update cost price — try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !busy) setOpen(false); }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="border-[#b8c8cf] text-[#334650]">
          <Coins className="h-4 w-4" aria-hidden /> Cost price
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="font-serif text-lg">Update cost price</DialogTitle>
          <DialogDescription>Current cost {formatNpr(item.costPrice)} — admin only, fully audited.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Field label="Cost price (NPR)" required>
            <Input type="number" min={0} value={costPrice} onChange={(e) => setCostPrice(e.target.value)} className="font-mono" />
          </Field>
          <Field label="Reason" required hint="Why is the landed cost changing?">
            <Input value={reason} maxLength={100} onChange={(e) => setReason(e.target.value)} placeholder="Supplier price revision" />
          </Field>
          <FormError message={error} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={busy} className="border-[#b8c8cf] text-[#334650]">Cancel</Button>
          <Button onClick={() => void submit()} disabled={busy} className="bg-[#3681a6] text-white hover:bg-[#2b6a8a]">
            {busy && <InlineSpinner className="mr-1" />} Save cost price
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Edit product ─────────────────────────────────────────────────────────

function EditItemDialog({ item, onDone }: { item: InventoryItemResponse; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [barcode, setBarcode] = useState('');
  const [minStock, setMinStock] = useState('');
  const [maxStock, setMaxStock] = useState('');
  const [location, setLocation] = useState('');
  const [secondaryLocation, setSecondaryLocation] = useState('');
  const [warrantyMonths, setWarrantyMonths] = useState('');
  const [description, setDescription] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [qtyOnHand, setQtyOnHand] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(item.name);
    setBarcode(item.barcode ?? '');
    setMinStock(String(item.minStock));
    setMaxStock(item.maxStock !== null ? String(item.maxStock) : '');
    setLocation(item.location ?? '');
    setSecondaryLocation(item.secondaryLocation ?? '');
    setWarrantyMonths(item.warrantyMonths !== null ? String(item.warrantyMonths) : '');
    setDescription(item.description ?? '');
    setIsPublished(item.isPublished);
    setQtyOnHand(String(item.qtyOnHand));
    setReason('');
    setError(null);
  }, [open, item]);

  const locationChanged = location.trim() !== (item.location ?? '');
  const qtyChanged = qtyOnHand.trim() !== '' && parseInteger(qtyOnHand) !== item.qtyOnHand;
  const needReason = locationChanged || qtyChanged;

  async function submit() {
    setError(null);
    if (!name.trim()) { setError('Product name is required.'); return; }
    const minStockNum = parseInteger(minStock);
    if (minStockNum === null) { setError('Minimum stock must be a whole number ≥ 0.'); return; }
    const maxStockNum = parseInteger(maxStock);
    if (maxStock !== '' && maxStockNum === null) { setError('Maximum stock must be a whole number ≥ 0.'); return; }
    const warrantyNum = parseInteger(warrantyMonths);
    if (warrantyMonths !== '' && warrantyNum === null) { setError('Warranty months must be a whole number ≥ 0.'); return; }
    let newQty: number | undefined;
    if (qtyChanged) {
      newQty = parseInteger(qtyOnHand) ?? -1;
      if (newQty < 0) { setError('Quantity on hand must be a whole number ≥ 0.'); return; }
    }
    if (needReason && !reason.trim()) {
      setError('A stock adjustment reason is required because the quantity or location changed.');
      return;
    }

    const body: UpdateInventoryItemRequest = {
      name: name.trim(),
      barcode: barcode.trim() || undefined,
      minStock: minStockNum,
      maxStock: maxStockNum ?? undefined,
      location: location.trim() || undefined,
      secondaryLocation: secondaryLocation.trim() || undefined,
      warrantyMonths: warrantyNum ?? undefined,
      description: description.trim() || undefined,
      isPublished,
    };
    if (newQty !== undefined) body.qtyOnHand = newQty;
    if (needReason) body.stockAdjustmentReason = reason.trim();

    setBusy(true);
    try {
      await inventoryService.update(item.id, body);
      toast.success('Product updated');
      setOpen(false);
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? `${e.code}: ${e.message}` : 'Could not save changes — try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !busy) setOpen(false); }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="border-[#b8c8cf] text-[#334650]">
          <Pencil className="h-4 w-4" aria-hidden /> Edit
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle className="font-serif text-lg">Edit product</DialogTitle>
          <DialogDescription><span className="font-mono">{item.sku}</span> — {item.categoryName}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Name" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Barcode" hint="Optional.">
              <Input value={barcode} onChange={(e) => setBarcode(e.target.value)} className="font-mono" />
            </Field>
            <Field label="Min stock" required>
              <Input type="number" min={0} value={minStock} onChange={(e) => setMinStock(e.target.value)} className="font-mono" />
            </Field>
            <Field label="Max stock" hint="Optional.">
              <Input type="number" min={0} value={maxStock} onChange={(e) => setMaxStock(e.target.value)} className="font-mono" />
            </Field>
            <Field label="Location">
              <Input value={location} onChange={(e) => setLocation(e.target.value)} />
            </Field>
            <Field label="Secondary location" hint="Optional overflow rack.">
              <Input value={secondaryLocation} onChange={(e) => setSecondaryLocation(e.target.value)} />
            </Field>
            <Field label="Warranty (months)" hint="Optional.">
              <Input type="number" min={0} value={warrantyMonths} onChange={(e) => setWarrantyMonths(e.target.value)} className="font-mono" />
            </Field>
            <div className="flex items-center gap-2 pt-5">
              <Switch id="inv-edit-published" checked={isPublished} onCheckedChange={setIsPublished} />
              <span className="text-sm text-[#1a1b1c]">Published on storefront</span>
            </div>
            <Field label="Description" className="sm:col-span-2">
              <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            </Field>
            <Field
              label="Quantity on hand"
              hint={`Currently ${item.qtyOnHand}. Changing this (or the location) writes a stock movement.`}
            >
              <Input type="number" min={0} value={qtyOnHand} onChange={(e) => setQtyOnHand(e.target.value)} className="font-mono" />
            </Field>
            <Field
              label="Stock adjustment reason"
              required={needReason}
              hint={needReason
                ? 'Required — quantity or location changed.'
                : 'Only needed if quantity or location changes.'}
            >
              <Input value={reason} maxLength={100} onChange={(e) => setReason(e.target.value)} placeholder="Cycle count correction" />
            </Field>
          </div>
          <FormError message={error} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={busy} className="border-[#b8c8cf] text-[#334650]">Cancel</Button>
          <Button onClick={() => void submit()} disabled={busy} className="bg-[#3681a6] text-white hover:bg-[#2b6a8a]">
            {busy && <InlineSpinner className="mr-1" />} Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Details sheet ────────────────────────────────────────────────────────

function InventoryDetailsSheet({
  itemId,
  isAdmin,
  canManage,
  onClose,
  onMutated,
  onDeleted,
}: {
  itemId: string | null;
  isAdmin: boolean;
  canManage: boolean;
  onClose: () => void;
  onMutated: () => void;
  onDeleted: () => void;
}) {
  // The body is keyed by item id and only rendered while the sheet is open, so
  // every open starts with fresh, loading state (no setState-in-effect resets).
  return (
    <Sheet open={itemId !== null} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-[720px]">
        {itemId !== null && (
          <InventoryDetailsBody
            key={itemId}
            itemId={itemId}
            isAdmin={isAdmin}
            canManage={canManage}
            onMutated={onMutated}
            onDeleted={onDeleted}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function InventoryDetailsBody({
  itemId,
  isAdmin,
  canManage,
  onMutated,
  onDeleted,
}: {
  itemId: string;
  isAdmin: boolean;
  canManage: boolean;
  onMutated: () => void;
  onDeleted: () => void;
}) {
  const [details, setDetails] = useState<InventoryItemResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [movements, setMovements] = useState<StockMovementResponse[]>([]);
  const [movementsLoading, setMovementsLoading] = useState(true);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    inventoryService
      .get(itemId)
      .then((res) => { if (alive) { setDetails(res); setError(null); } })
      .catch((e: unknown) => { if (alive) setError(e instanceof ApiError ? e.message : 'Could not load this product.'); })
      .finally(() => { if (alive) setLoading(false); });
    movementService
      .byItem(itemId)
      .then((res) => { if (alive) setMovements(Array.isArray(res) ? res : []); })
      .catch(() => { if (alive) setMovements([]); })
      .finally(() => { if (alive) setMovementsLoading(false); });
    return () => { alive = false; };
  }, [itemId, version]);

  const reloadDetails = useCallback(() => {
    onMutated();
    setVersion((v) => v + 1);
  }, [onMutated]);

  return (
    <>
        <SheetHeader className="border-b border-[#b8c8cf] pb-3">
          <SheetTitle className="flex flex-wrap items-center gap-2 font-serif text-xl">
            {details?.name ?? 'Product details'}
            {details && <MetaBadge label={itemTypeLabel(details.itemType)} tone="accent" />}
          </SheetTitle>
          <SheetDescription>
            {details ? (
              <>
                <span className="font-mono">{details.sku}</span> · {details.categoryName}
                {details.subcategoryName ? ` / ${details.subcategoryName}` : ''}
              </>
            ) : (
              'Loading product…'
            )}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-6 px-4 py-5">
          {loading && (
            <div className="flex items-center gap-2 text-sm text-[#6f7578]" aria-busy="true">
              <InlineSpinner /> Loading product…
            </div>
          )}
          {!loading && error && (
            <p role="alert" className="rounded-md border border-[#92453e]/30 bg-[#92453e]/10 px-3 py-2 text-sm text-[#7a3932]">{error}</p>
          )}
          {!loading && !error && details && (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <DetailField label="SKU" mono>{details.sku}</DetailField>
                <DetailField label="Barcode" mono>{details.barcode ?? '—'}</DetailField>
                <DetailField label="Brand">{details.brandName ?? '—'}</DetailField>
                <DetailField label="Manufacturer part no." mono>{details.manufacturerPartNo ?? '—'}</DetailField>
                <DetailField label="Category">{details.categoryName}</DetailField>
                <DetailField label="Subcategory">{details.subcategoryName ?? '—'}</DetailField>
                <DetailField label="Cost price" mono>{formatNpr(details.costPrice)}</DetailField>
                <DetailField label="Selling price" mono>{formatNpr(details.sellingPrice)}</DetailField>
                <DetailField label="Min price" mono>{details.minPrice !== null ? formatNpr(details.minPrice) : '—'}</DetailField>
                <DetailField label="Qty on hand" mono>{details.qtyOnHand}</DetailField>
                <DetailField label="Min / max stock" mono>{details.minStock} / {details.maxStock ?? '—'}</DetailField>
                <DetailField label="Location">{details.location ?? '—'}</DetailField>
                <DetailField label="Secondary location">{details.secondaryLocation ?? '—'}</DetailField>
                <DetailField label="Warranty">{details.warrantyMonths !== null ? `${details.warrantyMonths} mo` : '—'}</DetailField>
                <DetailField label="Published">{details.isPublished ? 'Yes' : 'No'}</DetailField>
                <DetailField label="Description" wide>{details.description ?? '—'}</DetailField>
              </div>

              {canManage && (
                <div className="flex flex-wrap items-center gap-2">
                  <StockAdjustDialog item={details} onDone={reloadDetails} />
                  <PricingDialog item={details} onDone={reloadDetails} />
                  {isAdmin && <CostPriceDialog item={details} onDone={reloadDetails} />}
                  <EditItemDialog item={details} onDone={reloadDetails} />
                  {isAdmin && (
                    <ConfirmButton
                      title="Delete product"
                      description={`This permanently removes “${details.name}” (${details.sku}) and its stock ledger entries. This cannot be undone.`}
                      confirmLabel="Delete product"
                      onConfirm={async () => {
                        try {
                          await inventoryService.remove(details.id);
                          toast.success('Product deleted');
                          onDeleted();
                        } catch (e) {
                          toast.error(e instanceof ApiError ? e.message : 'Could not delete the product.');
                        }
                      }}
                      trigger={
                        <Button variant="outline" size="sm" className="border-[#92453e]/40 text-[#92453e] hover:bg-[#92453e]/10">
                          <Trash2 className="h-4 w-4" aria-hidden /> Delete
                        </Button>
                      }
                    />
                  )}
                </div>
              )}

              <section className="space-y-2">
                <h3 className="font-serif text-sm font-semibold text-[#1a1b1c]">Compatibility</h3>
                {details.compatibilities.length === 0 ? (
                  <p className="text-sm text-[#6f7578]">No model compatibility recorded.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {details.compatibilities.map((c) => (
                      <li key={c.modelId} className="flex flex-wrap items-center gap-2 rounded-md border border-[#b8c8cf] bg-white px-3 py-2 text-sm">
                        <span className="font-medium text-[#1a1b1c]">{c.modelName}</span>
                        {c.notes && <span className="text-xs text-[#6f7578]">{c.notes}</span>}
                        <span className="ml-auto">
                          <MetaBadge label={c.isOem ? 'OEM' : 'Aftermarket'} tone={c.isOem ? 'accent' : 'neutral'} />
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="space-y-2">
                <h3 className="flex items-center gap-2 font-serif text-sm font-semibold text-[#1a1b1c]">
                  <History className="h-4 w-4 text-[#334650]" aria-hidden /> Movement history
                </h3>
                {movementsLoading ? (
                  <div className="flex items-center gap-2 text-sm text-[#6f7578]" aria-busy="true">
                    <InlineSpinner /> Loading movements…
                  </div>
                ) : movements.length === 0 ? (
                  <p className="text-sm text-[#6f7578]">No stock movements yet.</p>
                ) : (
                  <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                    {movements.map((m) => {
                      const meta = movementMeta(m.movementType);
                      return (
                        <div key={m.id} className="rounded-md border border-[#b8c8cf] bg-white px-3 py-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <MetaBadge label={meta.label} tone={meta.tone} />
                            <span className={cn('font-mono text-sm font-semibold', m.qtyDelta > 0 ? 'text-[#46875c]' : m.qtyDelta < 0 ? 'text-[#92453e]' : 'text-[#334650]')}>
                              {m.qtyDelta > 0 ? '+' : ''}{m.qtyDelta}
                            </span>
                            <span className="text-xs text-[#6f7578]">
                              → qty after <span className="font-mono text-[#1a1b1c]">{m.qtyAfter}</span>
                            </span>
                            <span className="ml-auto text-xs text-[#6f7578]">{formatDateTime(m.createdAt)}</span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#6f7578]">
                            {m.refDisplay && <span>Ref: <span className="font-mono">{m.refDisplay}</span></span>}
                            {m.reason && <span>Reason: {m.reason}</span>}
                            {m.userName && <span>By {m.userName}</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
    </>
  );
}

// ─── Main module ──────────────────────────────────────────────────────────

export function InventoryModule() {
  const { user } = useApp();
  const roles = user?.roles ?? [];
  const isAdmin = roles.includes('ADMIN');
  const canManage = isAdmin || roles.includes('SERVICE');

  // Filters
  const [itemType, setItemType] = useState<'' | InventoryItemType>('');
  const [searchInput, setSearchInput] = useState('');
  const search = useDebounced(searchInput);
  const [category, setCategory] = useState('');
  const [categories, setCategories] = useState<Record<string, string>>({});
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(0);

  // List state
  const [data, setData] = useState<NormalizedList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Low stock alerts
  const [lowStock, setLowStock] = useState<LowStockAlert[]>([]);

  // Create dialog & details sheet
  const [createOpen, setCreateOpen] = useState(false);
  const [detailsId, setDetailsId] = useState<string | null>(null);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await inventoryService.list({
        itemType: itemType || undefined,
        category: category || undefined,
        search: search || undefined,
        lowStockOnly: lowStockOnly || undefined,
        page,
        size: PAGE_SIZE,
      });
      setData(res);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load inventory.');
    } finally {
      setLoading(false);
    }
  }, [itemType, category, search, lowStockOnly, page]);

  const loadLowStock = useCallback(async () => {
    try {
      const res = await inventoryService.lowStock();
      setLowStock(Array.isArray(res) ? res : []);
    } catch {
      setLowStock([]);
    }
  }, []);

  useEffect(() => { void loadList(); }, [loadList]);
  useEffect(() => { void loadLowStock(); }, [loadLowStock]);
  useEffect(() => { setPage(0); }, [search, itemType, category, lowStockOnly]);

  // Category options depend on the selected kind.
  useEffect(() => {
    setCategory('');
    if (!itemType) {
      setCategories({});
      return;
    }
    let alive = true;
    inventoryService
      .categories(itemType)
      .then((res) => { if (alive) setCategories(res ?? {}); })
      .catch(() => { if (alive) setCategories({}); });
    return () => { alive = false; };
  }, [itemType]);

  const refreshLists = useCallback(() => {
    void loadList();
    void loadLowStock();
  }, [loadList, loadLowStock]);

  const items = data?.content ?? [];
  const total = data?.totalElements ?? 0;
  const rangeFrom = data && total > 0 ? data.page * data.size + 1 : 0;
  const rangeTo = data ? Math.min((data.page + 1) * data.size, total) : 0;

  return (
    <div className="space-y-5">
      <AdminSection
        title="Parts & accessories"
        description="Spare part and accessory stock — quantities, pricing and movements."
        actions={canManage ? (
          <Button size="sm" onClick={() => setCreateOpen(true)} className="bg-[#3681a6] text-white hover:bg-[#2b6a8a]">
            <Plus className="h-4 w-4" aria-hidden /> Add product
          </Button>
        ) : undefined}
      >
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#b8c8cf] bg-white p-3 shadow-sm">
          <Tabs
            value={itemType || 'ALL'}
            onValueChange={(v) => setItemType(v === 'ALL' ? '' : (v as InventoryItemType))}
          >
            <TabsList className="bg-[#eff0f1]">
              <TabsTrigger value="ALL">All</TabsTrigger>
              <TabsTrigger value="SPARE_PART">Spare parts</TabsTrigger>
              <TabsTrigger value="ACCESSORY">Accessories</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="relative min-w-[210px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6f7578]" aria-hidden />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search SKU, name or brand…"
              className="pl-8"
              aria-label="Search inventory"
            />
          </div>
          {itemType !== '' && (
            <Select
              value={category || 'ALL'}
              onValueChange={(v) => setCategory(v === 'ALL' ? '' : v)}
            >
              <SelectTrigger className="w-[190px]" aria-label="Filter by category">
                <SelectValue placeholder="All categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All categories</SelectItem>
                {Object.entries(categories).map(([slug, label]) => (
                  <SelectItem key={slug} value={slug}>{label || humanize(slug)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <div className="flex items-center gap-2">
            <Switch
              checked={lowStockOnly}
              onCheckedChange={setLowStockOnly}
              aria-label="Low stock only"
            />
            <span className="text-sm text-[#334650]">Low stock only</span>
          </div>
        </div>
      </AdminSection>

      {/* Low stock banner */}
      {lowStock.length > 0 && (
        <div className="rounded-lg border border-[#a18347]/40 bg-[#a18347]/5 p-3">
          <div className="flex items-center gap-2">
            <TriangleAlert className="h-4 w-4 text-[#a18347]" aria-hidden />
            <p className="text-sm font-medium text-[#7d6436]">
              Low stock — {lowStock.length} item{lowStock.length === 1 ? '' : 's'} at or below minimum
            </p>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {lowStock.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setDetailsId(a.id)}
                className="flex flex-wrap items-center gap-2 rounded-md border border-[#a18347]/40 bg-white px-2.5 py-1.5 text-xs text-[#334650] transition hover:border-[#a18347] hover:shadow-sm"
              >
                <span className="font-medium text-[#1a1b1c]">{a.name}</span>
                <span className="font-mono text-[11px] text-[#6f7578]">{a.sku}</span>
                <span className="font-mono text-[#7a3932]">{a.qtyOnHand}/{a.minStock}</span>
                <span className="rounded bg-[#a18347]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#7d6436]">
                  reorder {a.suggestedReorderQty}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* List */}
      <div className="overflow-hidden rounded-lg border border-[#b8c8cf] bg-white shadow-sm">
        {loading ? (
          <div className="p-4"><TableSkeleton rows={6} /></div>
        ) : error ? (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <p role="alert" className="text-sm text-[#7a3932]">{error}</p>
            <Button size="sm" variant="outline" onClick={() => void loadList()} className="border-[#b8c8cf] text-[#334650]">Retry</Button>
          </div>
        ) : items.length === 0 ? (
          <AdminEmpty
            icon={PackageSearch}
            title="No products found"
            hint={lowStockOnly ? 'Nothing is at or below its minimum stock right now.' : 'Adjust the filters, or add a new product with variants.'}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-[#b8c8cf] hover:bg-transparent">
                    <TableHead className="h-10 text-xs uppercase tracking-wide text-[#6f7578]">SKU</TableHead>
                    <TableHead className="h-10 text-xs uppercase tracking-wide text-[#6f7578]">Product</TableHead>
                    <TableHead className="h-10 text-xs uppercase tracking-wide text-[#6f7578]">Brand</TableHead>
                    <TableHead className="h-10 text-xs uppercase tracking-wide text-[#6f7578]">Qty on hand</TableHead>
                    <TableHead className="h-10 text-xs uppercase tracking-wide text-[#6f7578]">Price</TableHead>
                    <TableHead className="h-10 text-xs uppercase tracking-wide text-[#6f7578]">Stock value</TableHead>
                    <TableHead className="h-10 text-xs uppercase tracking-wide text-[#6f7578]">Status</TableHead>
                    <TableHead className="h-10 w-12 text-xs uppercase tracking-wide text-[#6f7578]"><span className="sr-only">Actions</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => {
                    const bucket = item.statusCategories?.[0];
                    const bucketMeta = bucket ? stockBucketMeta(bucket) : null;
                    return (
                      <TableRow key={item.id} className="border-[#b8c8cf] hover:bg-[#eff0f1]/60">
                        <TableCell className="font-mono text-sm text-[#334650]">{item.sku}</TableCell>
                        <TableCell>
                          <button
                            type="button"
                            onClick={() => setDetailsId(item.id)}
                            className="text-left text-sm font-medium text-[#1a1b1c] hover:text-[#2b6a8a] hover:underline"
                          >
                            {item.name}
                          </button>
                          {item.size && <span className="mt-0.5 block text-xs text-[#6f7578]">Size {item.size}</span>}
                        </TableCell>
                        <TableCell className="text-sm text-[#334650]">{item.brandName ?? '—'}</TableCell>
                        <TableCell className="whitespace-nowrap font-mono text-sm">
                          <span className={cn('font-semibold', qtyTone(item.qtyOnHand, item.minStock))}>{item.qtyOnHand}</span>
                          <span className="ml-1.5 text-[11px] font-normal text-[#6f7578]">min {item.minStock}</span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap font-mono text-sm">{formatNpr(item.sellingPrice)}</TableCell>
                        <TableCell className="whitespace-nowrap font-mono text-sm text-[#6f7578]">{formatNpr(item.stockValue)}</TableCell>
                        <TableCell>
                          {bucketMeta ? <MetaBadge label={bucketMeta.label} tone={bucketMeta.tone} /> : <span className="text-sm text-[#6f7578]">—</span>}
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-[#334650]" aria-label={`Actions for ${item.sku}`}>
                                <MoreHorizontal className="h-4 w-4" aria-hidden />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44">
                              <DropdownMenuItem onSelect={() => setDetailsId(item.id)}>
                                <PackageSearch className="h-4 w-4" aria-hidden /> Open details
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            <div className="flex items-center justify-between border-t border-[#b8c8cf] px-4 py-3">
              <p className="font-mono text-xs text-[#6f7578]">
                {total === 0 ? '0 items' : `${rangeFrom}–${rangeTo} of ${total} items`}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 0 || loading}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="border-[#b8c8cf] text-[#334650]"
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={Boolean(data?.last) || loading || total === 0}
                  onClick={() => setPage((p) => p + 1)}
                  className="border-[#b8c8cf] text-[#334650]"
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      <CreateProductDialog
        open={createOpen}
        defaultItemType={itemType}
        onClose={() => setCreateOpen(false)}
        onCreated={refreshLists}
      />

      <InventoryDetailsSheet
        itemId={detailsId}
        isAdmin={isAdmin}
        canManage={canManage}
        onClose={() => setDetailsId(null)}
        onMutated={refreshLists}
        onDeleted={() => {
          setDetailsId(null);
          refreshLists();
        }}
      />
    </div>
  );
}

type NormalizedList = Awaited<ReturnType<typeof inventoryService.list>>;
