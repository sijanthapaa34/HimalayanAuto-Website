'use client';

// Dashboard › Products — accessories & spare parts listing, stock movement
// recording, and the create/edit dialog with compatibility chips.

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  ArrowLeftRight,
  EyeOff,
  Globe,
  MoreHorizontal,
  Package,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  TriangleAlert,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { SafeImage } from '@/components/SafeImage';
import {
  AdminEmpty,
  Field,
  InlineSpinner,
  TableSkeleton,
} from '@/components/dashboard/shared';
import { MovementTypeBadge, PublishStatusBadge } from '@/components/status-badges';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { useApp } from '@/components/providers/AppProvider';
import { apiGet, apiSend, apiUpload } from '@/lib/client-api';
import { formatDate, formatDateTime, formatNpr } from '@/lib/format';
import {
  isLowStock,
  MOVEMENT_TYPES,
  MOVEMENT_TYPE_LABELS,
  PUBLISH_STATUSES,
  PUBLISH_STATUS_LABELS,
} from '@/lib/public-status';
import { can } from '@/lib/rbac';
import type { AdminMotorcycle, AdminProduct, StockMovementView } from '@/lib/types';
import { cn } from '@/lib/utils';

// ─── Local constants & helpers ─────────────────────────────────────────

type ProductKind = 'ACCESSORY' | 'PART';

const CATEGORY_SUGGESTIONS = [
  'Helmets',
  'Riding Gear',
  'Luggage',
  'Electronics',
  'Brakes',
  'Engine',
  'Drivetrain',
  'Electrical',
  'Consumables',
];

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong';
}

interface ProductForm {
  sku: string;
  barcode: string;
  name: string;
  slug: string;
  slugTouched: boolean;
  category: string;
  description: string;
  image: string;
  priceNpr: string;
  costNpr: string;
  supplier: string;
  qtyOnHand: string;
  minStock: string;
  compatibleWith: string[];
  featured: boolean;
}

function emptyProductForm(): ProductForm {
  return {
    sku: '',
    barcode: '',
    name: '',
    slug: '',
    slugTouched: false,
    category: '',
    description: '',
    image: '',
    priceNpr: '',
    costNpr: '',
    supplier: '',
    qtyOnHand: '0',
    minStock: '3',
    compatibleWith: [],
    featured: false,
  };
}

function formFromProduct(p: AdminProduct): ProductForm {
  return {
    sku: p.sku,
    barcode: p.barcode ?? '',
    name: p.name,
    slug: p.slug,
    slugTouched: true,
    category: p.category ?? '',
    description: p.description ?? '',
    image: p.image ?? '',
    priceNpr: String(p.priceNpr),
    costNpr: p.costNpr != null ? String(p.costNpr) : '',
    supplier: p.supplier ?? '',
    qtyOnHand: String(p.qtyOnHand),
    minStock: String(p.minStock),
    compatibleWith: [...(p.compatibleWith ?? [])],
    featured: Boolean(p.featured),
  };
}

// ─── Component ─────────────────────────────────────────────────────────

export function ProductsManager() {
  const { staff } = useApp();
  const role = staff?.role ?? '';
  const edit = can(role, 'products.edit');
  const publish = can(role, 'products.publish');
  const del = can(role, 'products.delete');
  const adjust = can(role, 'stock.adjust');
  const seeCost = can(role, 'cost.view');

  const [kind, setKind] = useState<ProductKind>('ACCESSORY');
  const [rows, setRows] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState('');
  const [pubFilter, setPubFilter] = useState('ALL');

  // Editor dialog
  const [editing, setEditing] = useState<AdminProduct | 'new' | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyProductForm);
  const [productImageUrl, setProductImageUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [motoOptions, setMotoOptions] = useState<AdminMotorcycle[] | null>(null);
  const [motoError, setMotoError] = useState<string | null>(null);
  const [motoAttempt, setMotoAttempt] = useState(0);

  // Stock movement dialog
  const [stockRow, setStockRow] = useState<AdminProduct | null>(null);
  const [movements, setMovements] = useState<StockMovementView[]>([]);
  const [movLoading, setMovLoading] = useState(false);
  const [movError, setMovError] = useState<string | null>(null);
  const [liveQty, setLiveQty] = useState<number | null>(null);
  const [movType, setMovType] = useState('RECEIVE');
  const [movQty, setMovQty] = useState('1');
  const [movRef, setMovRef] = useState('');
  const [movNote, setMovNote] = useState('');
  const [movSaving, setMovSaving] = useState(false);

  const [pendingDelete, setPendingDelete] = useState<AdminProduct | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<{ products: AdminProduct[] }>(`/api/admin/products?kind=${kind}`);
      setRows(res.products ?? []);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [kind]);

  useEffect(() => {
    void load();
  }, [load]);

  const refetch = useCallback(() => load(), [load]);

  const refreshMovements = useCallback(async (id: string) => {
    setMovLoading(true);
    setMovError(null);
    try {
      const res = await apiGet<{ product: AdminProduct; movements: StockMovementView[] }>(
        `/api/admin/products/${id}`,
      );
      setMovements((res.movements ?? []).slice(0, 5));
      if (res.product) setLiveQty(res.product.qtyOnHand);
    } catch (err) {
      setMovements([]);
      setMovError(errMsg(err));
    } finally {
      setMovLoading(false);
    }
  }, []);

  // Fetch recent movements whenever the stock dialog opens.
  useEffect(() => {
    if (!stockRow) return;
    void refreshMovements(stockRow.id);
  }, [stockRow, refreshMovements]);

  // Fetch the motorcycle catalog for compatibility chips when the editor opens.
  useEffect(() => {
    if (editing === null) return;
    let cancelled = false;
    setMotoOptions(null);
    setMotoError(null);
    apiGet<{ motorcycles: AdminMotorcycle[] }>('/api/admin/motorcycles')
      .then((res) => {
        if (!cancelled) setMotoOptions(res.motorcycles ?? []);
      })
      .catch((err) => {
        if (!cancelled) setMotoError(errMsg(err));
      });
    return () => {
      cancelled = true;
    };
  }, [editing, motoAttempt]);

  const filtered = useMemo(
    () =>
      rows.filter((p) => {
        if (pubFilter !== 'ALL' && p.publishStatus !== pubFilter) return false;
        const needle = q.trim().toLowerCase();
        if (
          needle &&
          !p.name.toLowerCase().includes(needle) &&
          !p.sku.toLowerCase().includes(needle)
        )
          return false;
        return true;
      }),
    [rows, q, pubFilter],
  );

  const editingRow = editing && editing !== 'new' ? editing : null;

  // ── Dialog open helpers ──

  function openCreate() {
    setForm(emptyProductForm());
    setProductImageUrl('');
    setMotoAttempt((a) => a + 1);
    setEditing('new');
  }

  function openEdit(p: AdminProduct) {
    setForm(formFromProduct(p));
    setProductImageUrl('');
    setMotoAttempt((a) => a + 1);
    setEditing(p);
  }

  function openStockDialog(p: AdminProduct) {
    setStockRow(p);
    setLiveQty(p.qtyOnHand);
    setMovements([]);
    setMovError(null);
    setMovType('RECEIVE');
    setMovQty('1');
    setMovRef('');
    setMovNote('');
  }

  // ── Mutations ──

  async function setPublishStatus(p: AdminProduct, action: 'PUBLISH' | 'UNPUBLISH') {
    try {
      await apiSend(`/api/admin/products/${p.id}/publish`, 'POST', { action });
      toast.success(
        action === 'PUBLISH'
          ? 'Published — now live on the website'
          : 'Unpublished — removed from the website',
      );
      void refetch();
    } catch (err) {
      toast.error(errMsg(err));
    }
  }

  async function handleDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await apiSend(`/api/admin/products/${pendingDelete.id}`, 'DELETE');
      toast.success(`Deleted “${pendingDelete.name}”`);
      setPendingDelete(null);
      void refetch();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setDeleting(false);
    }
  }

  async function handleMovement() {
    if (!stockRow) return;
    const qty = Number(movQty);
    if (!Number.isInteger(qty) || (movType === 'ADJUST' ? qty < 0 : qty < 1)) {
      toast.error(
        movType === 'ADJUST'
          ? 'Enter the new on-hand quantity (0 or more)'
          : 'Enter a quantity of 1 or more',
      );
      return;
    }
    setMovSaving(true);
    try {
      await apiSend(`/api/admin/products/${stockRow.id}/stock`, 'POST', {
        type: movType,
        ...(movType === 'ADJUST' ? { newQty: qty } : { quantity: qty }),
        refDoc: movRef.trim() || undefined,
        note: movNote.trim() || undefined,
      });
      const newOnHand =
        movType === 'ADJUST'
          ? qty
          : stockRow.qtyOnHand + (movType === 'ISSUE' || movType === 'DAMAGE' ? -qty : qty);
      toast.success(`Stock updated — ${newOnHand} on hand`);
      setMovQty('1');
      setMovRef('');
      setMovNote('');
      void refreshMovements(stockRow.id);
      void refetch();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setMovSaving(false);
    }
  }

  async function handleImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const res = await apiUpload<{ url: string }>('/api/admin/upload', file);
      setForm((f) => ({ ...f, image: res.url }));
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setUploading(false);
    }
  }

  function toggleCompat(slug: string) {
    setForm((f) => ({
      ...f,
      compatibleWith: f.compatibleWith.includes(slug)
        ? f.compatibleWith.filter((s) => s !== slug)
        : [...f.compatibleWith, slug],
    }));
  }

  async function handleSave() {
    if (!editing) return;
    const name = form.name.trim();
    if (!name) {
      toast.error('Name is required');
      return;
    }
    const sku = form.sku.trim();
    if (!sku) {
      toast.error('SKU is required');
      return;
    }
    const price = Number(form.priceNpr);
    if (!Number.isFinite(price) || price <= 0) {
      toast.error('Enter a valid selling price');
      return;
    }
    const minStock = Number(form.minStock === '' ? '0' : form.minStock);
    if (!Number.isInteger(minStock) || minStock < 0) {
      toast.error('Low-stock threshold must be 0 or more');
      return;
    }
    let cost: number | null = null;
    if (seeCost && form.costNpr.trim() !== '') {
      const parsed = Number(form.costNpr);
      if (!Number.isFinite(parsed) || parsed < 0) {
        toast.error('Enter a valid cost price');
        return;
      }
      cost = Math.round(parsed);
    }
    let qty = 0;
    if (editing === 'new') {
      qty = Number(form.qtyOnHand === '' ? '0' : form.qtyOnHand);
      if (!Number.isInteger(qty) || qty < 0) {
        toast.error('Quantity on hand must be 0 or more');
        return;
      }
    }
    const body = {
      kind,
      sku,
      barcode: form.barcode.trim() || undefined,
      name,
      slug: form.slug.trim() || slugify(name),
      category: form.category.trim(),
      description: form.description,
      image: form.image.trim(),
      priceNpr: Math.round(price),
      ...(seeCost ? { costNpr: cost, supplier: form.supplier.trim() || null } : {}),
      qtyOnHand: editing === 'new' ? qty : editing.qtyOnHand,
      minStock,
      compatibleWith: form.compatibleWith,
      featured: form.featured,
    };
    setSaving(true);
    try {
      if (editing === 'new') await apiSend('/api/admin/products', 'POST', body);
      else await apiSend(`/api/admin/products/${editing.id}`, 'PUT', body);
      toast.success('Product saved');
      setEditing(null);
      void refetch();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  }

  // ── Render ──

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={kind} onValueChange={(v) => setKind(v as ProductKind)}>
          <TabsList>
            <TabsTrigger value="ACCESSORY">Accessories</TabsTrigger>
            <TabsTrigger value="PART">Spare Parts</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a9095]" aria-hidden />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name or SKU"
            aria-label="Search products"
            className="w-48 pl-8"
          />
        </div>
        <Select value={pubFilter} onValueChange={setPubFilter}>
          <SelectTrigger className="w-36" aria-label="Filter by publish status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All publishing</SelectItem>
            {PUBLISH_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {PUBLISH_STATUS_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {edit && (
          <Button
            className="ml-auto min-h-11 bg-accent-brand text-white hover:bg-accent-deep"
            onClick={openCreate}
          >
            <Plus /> New {kind === 'ACCESSORY' ? 'accessory' : 'part'}
          </Button>
        )}
      </div>

      {loading && <TableSkeleton rows={8} />}

      {!loading && error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-bad/30 bg-bad/5 p-3 text-sm text-bad">
          <span>{error}</span>
          <Button variant="outline" size="sm" className="min-h-9" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      )}

      {!loading && !error && rows.length === 0 && (
        <div className="space-y-3">
          <AdminEmpty
            icon={Package}
            title={kind === 'ACCESSORY' ? 'No accessories yet' : 'No spare parts yet'}
            hint="Add your first product — it goes live on the website when published."
          />
          {edit && (
            <div className="flex justify-center">
              <Button
                className="min-h-11 bg-accent-brand text-white hover:bg-accent-deep"
                onClick={openCreate}
              >
                <Plus /> New {kind === 'ACCESSORY' ? 'accessory' : 'part'}
              </Button>
            </div>
          )}
        </div>
      )}

      {!loading && !error && rows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-line bg-white">
          <Table>
            <TableHeader>
              <TableRow className="border-line">
                <TableHead className="text-xs">Thumbnail</TableHead>
                <TableHead className="text-xs">Product</TableHead>
                <TableHead className="text-xs">Price</TableHead>
                <TableHead className="text-xs">Stock</TableHead>
                <TableHead className="text-xs">Publishing</TableHead>
                <TableHead className="text-xs">Updated</TableHead>
                <TableHead className="text-right text-xs">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((p) => (
                <TableRow key={p.id} className="border-line">
                  <TableCell>
                    <SafeImage
                      src={p.image || null}
                      alt={p.name}
                      className="h-11 w-16 rounded object-cover"
                    />
                  </TableCell>
                  <TableCell>
                    <p className="font-medium text-ink">{p.name}</p>
                    <p className="font-mono text-xs text-[#6f7578]">{p.sku}</p>
                    <p className="text-xs text-[#6f7578]">{p.category}</p>
                  </TableCell>
                  <TableCell className="font-mono text-sm whitespace-nowrap">{formatNpr(p.priceNpr)}</TableCell>
                  <TableCell>
                    <p className="font-mono text-sm">{p.qtyOnHand}</p>
                    {isLowStock(p.qtyOnHand, p.minStock) ? (
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-warn">
                        <TriangleAlert className="h-3.5 w-3.5" aria-hidden /> min {p.minStock}
                      </p>
                    ) : (
                      <p className="mt-0.5 text-xs text-[#6f7578]">min {p.minStock}</p>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <PublishStatusBadge status={p.publishStatus} />
                      {p.featured && (
                        <Star
                          className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
                          role="img"
                          aria-label="Featured"
                        />
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs whitespace-nowrap text-[#6f7578]">
                    {formatDate(p.updatedAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="min-h-9"
                          aria-label={`Actions for ${p.name}`}
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-56">
                        {edit && (
                          <DropdownMenuItem onSelect={() => openEdit(p)}>
                            <Pencil /> Edit
                          </DropdownMenuItem>
                        )}
                        {adjust && (
                          <DropdownMenuItem onSelect={() => openStockDialog(p)}>
                            <ArrowLeftRight /> Stock movement
                          </DropdownMenuItem>
                        )}
                        {publish && p.publishStatus === 'PUBLISHED' && (
                          <DropdownMenuItem onSelect={() => void setPublishStatus(p, 'UNPUBLISH')}>
                            <EyeOff /> Unpublish
                          </DropdownMenuItem>
                        )}
                        {publish && p.publishStatus !== 'PUBLISHED' && (
                          <DropdownMenuItem onSelect={() => void setPublishStatus(p, 'PUBLISH')}>
                            <Globe /> Publish
                          </DropdownMenuItem>
                        )}
                        {del && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-bad focus:text-bad"
                              onSelect={() => setPendingDelete(p)}
                            >
                              <Trash2 /> Delete…
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow className="border-line">
                  <TableCell colSpan={7} className="py-8 text-center text-sm text-[#6f7578]">
                    No {kind === 'ACCESSORY' ? 'accessories' : 'parts'} match the current filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Delete confirmation */}
      <Dialog
        open={pendingDelete !== null}
        onOpenChange={(o) => {
          if (!o) setPendingDelete(null);
        }}
      >
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Delete this product?</DialogTitle>
            <DialogDescription>
              “{pendingDelete?.name}” ({pendingDelete?.sku}) will be permanently removed. This cannot
              be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => void handleDelete()} disabled={deleting}>
              {deleting ? <InlineSpinner /> : <Trash2 className="h-4 w-4" />} Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Stock movement dialog */}
      <Dialog
        open={stockRow !== null}
        onOpenChange={(o) => {
          if (!o) setStockRow(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto scroll-area sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Stock movement — {stockRow?.name}</DialogTitle>
            <DialogDescription>
              Record receiving, issues, damage and corrections. Every movement is logged against your
              account.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border border-line bg-mist px-3 py-2">
              <span className="text-sm text-[#6f7578]">On hand</span>
              <span className="font-mono text-lg font-semibold text-ink">{liveQty ?? stockRow?.qtyOnHand ?? 0}</span>
            </div>

            {movLoading ? (
              <TableSkeleton rows={3} />
            ) : movError ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-bad/30 bg-bad/5 p-2.5 text-sm text-bad">
                <span>{movError}</span>
                <Button
                  variant="outline"
                  size="sm"
                  className="min-h-9"
                  onClick={() => stockRow && void refreshMovements(stockRow.id)}
                >
                  Retry
                </Button>
              </div>
            ) : movements.length === 0 ? (
              <p className="text-sm text-[#6f7578]">No movements recorded yet.</p>
            ) : (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#6f7578]">
                  Recent movements
                </p>
                {movements.map((mv) => (
                  <div
                    key={mv.id}
                    className="flex flex-wrap items-center gap-2 rounded-md border border-line px-2.5 py-1.5 text-sm"
                  >
                    <MovementTypeBadge type={mv.type} />
                    <span
                      className={cn(
                        'font-mono text-xs font-semibold',
                        mv.qtyDelta >= 0 ? 'text-ok' : 'text-bad',
                      )}
                    >
                      {mv.qtyDelta >= 0 ? `+${mv.qtyDelta}` : mv.qtyDelta}
                    </span>
                    {mv.refDoc && <span className="font-mono text-xs text-[#6f7578]">{mv.refDoc}</span>}
                    {mv.staffName && <span className="text-xs text-[#6f7578]">{mv.staffName}</span>}
                    <span className="ml-auto text-xs whitespace-nowrap text-[#6f7578]">
                      {formatDateTime(mv.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-3 border-t border-line pt-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Type">
                  <Select value={movType} onValueChange={setMovType}>
                    <SelectTrigger aria-label="Movement type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MOVEMENT_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {MOVEMENT_TYPE_LABELS[t]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field
                  label={movType === 'ADJUST' ? 'New quantity' : 'Quantity'}
                  hint={
                    movType === 'ADJUST'
                      ? 'Sets the counted on-hand total'
                      : 'RECEIVE / RETURN add stock · ISSUE / DAMAGE remove stock'
                  }
                >
                  <Input
                    type="number"
                    min={movType === 'ADJUST' ? 0 : 1}
                    className="font-mono"
                    value={movQty}
                    onChange={(e) => setMovQty(e.target.value)}
                  />
                </Field>
              </div>
              <Field label="Reference" hint="e.g. PO-2026-0089">
                <Input
                  value={movRef}
                  onChange={(e) => setMovRef(e.target.value)}
                  placeholder="PO-2026-0089"
                />
              </Field>
              <Field label="Note">
                <Input
                  value={movNote}
                  onChange={(e) => setMovNote(e.target.value)}
                  placeholder="Optional note"
                />
              </Field>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setStockRow(null)}>
              Cancel
            </Button>
            <Button
              className="min-h-11 bg-accent-brand text-white hover:bg-accent-deep"
              onClick={() => void handleMovement()}
              disabled={movSaving}
            >
              {movSaving && <InlineSpinner />} Record movement
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create / edit dialog */}
      <Dialog
        open={editing !== null}
        onOpenChange={(o) => {
          if (!o) setEditing(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto scroll-area sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {editing === 'new'
                ? `New ${kind === 'ACCESSORY' ? 'accessory' : 'part'}`
                : `Edit — ${editingRow?.name ?? 'product'}`}
            </DialogTitle>
            <DialogDescription>
              {editing === 'new'
                ? 'Products appear on the public website once they are published.'
                : 'Changes to published products are visible on the website immediately.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            {/* Basics */}
            <section className="space-y-3">
              <h3 className="border-b border-line pb-1.5 text-xs font-semibold uppercase tracking-wide text-[#6f7578]">
                Basics
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Type" hint="Set by the tab you opened this form from.">
                  <div className="flex h-9 items-center rounded-md border border-line bg-mist px-3 text-sm text-[#334650]">
                    {kind === 'ACCESSORY' ? 'Accessory' : 'Spare part'}
                  </div>
                </Field>
                <Field label="SKU" required>
                  <Input
                    value={form.sku}
                    onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
                    placeholder="e.g. CFM-ACC-0092"
                    className="font-mono"
                  />
                </Field>
                <Field label="Barcode">
                  <Input
                    value={form.barcode}
                    onChange={(e) => setForm((f) => ({ ...f, barcode: e.target.value }))}
                    className="font-mono"
                  />
                </Field>
                <Field label="Name" required>
                  <Input
                    value={form.name}
                    onChange={(e) => {
                      const name = e.target.value;
                      setForm((f) => ({ ...f, name, slug: f.slugTouched ? f.slug : slugify(name) }));
                    }}
                    placeholder="e.g. CFMoto Carbon Helmet"
                  />
                </Field>
                <Field label="Slug" hint="URL segment">
                  <Input
                    value={form.slug}
                    onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value, slugTouched: true }))}
                    placeholder="e.g. cfmoto-carbon-helmet"
                  />
                </Field>
                <Field label="Category">
                  <Input
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    list="product-category-options"
                    placeholder="Start typing for suggestions"
                  />
                  <datalist id="product-category-options">
                    {CATEGORY_SUGGESTIONS.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </Field>
                <Field label="Description" className="sm:col-span-2">
                  <Textarea
                    rows={4}
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  />
                </Field>
              </div>
            </section>

            {/* Media */}
            <section className="space-y-3">
              <h3 className="border-b border-line pb-1.5 text-xs font-semibold uppercase tracking-wide text-[#6f7578]">
                Media
              </h3>
              <div className="flex flex-wrap items-start gap-3">
                <SafeImage
                  src={form.image || null}
                  alt="Product image"
                  className="h-24 w-24 rounded-md border border-line object-cover"
                />
                <div className="min-w-56 flex-1 space-y-2">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleImageUpload(e)}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-9"
                      onClick={() => fileRef.current?.click()}
                      disabled={uploading}
                    >
                      {uploading ? <InlineSpinner /> : <Upload className="h-4 w-4" />} Upload image
                    </Button>
                    {form.image && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="min-h-9 text-bad"
                        onClick={() => setForm((f) => ({ ...f, image: '' }))}
                      >
                        <X className="h-4 w-4" /> Remove
                      </Button>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      value={productImageUrl}
                      onChange={(e) => setProductImageUrl(e.target.value)}
                      placeholder="…or paste an image URL"
                      aria-label="Image URL"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-9"
                      disabled={!productImageUrl.trim()}
                      onClick={() => {
                        setForm((f) => ({ ...f, image: productImageUrl.trim() }));
                        setProductImageUrl('');
                      }}
                    >
                      Add
                    </Button>
                  </div>
                </div>
              </div>
            </section>

            {/* Pricing */}
            <section className="space-y-3">
              <h3 className="border-b border-line pb-1.5 text-xs font-semibold uppercase tracking-wide text-[#6f7578]">
                Pricing
              </h3>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Selling price" required>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-[#6f7578]">
                      NPR
                    </span>
                    <Input
                      type="number"
                      min={0}
                      className="pl-12 font-mono"
                      value={form.priceNpr}
                      onChange={(e) => setForm((f) => ({ ...f, priceNpr: e.target.value }))}
                    />
                  </div>
                </Field>
                {seeCost && (
                  <>
                    <Field label="Cost" hint="Internal — never shown publicly">
                      <div className="relative">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-[#6f7578]">
                          NPR
                        </span>
                        <Input
                          type="number"
                          min={0}
                          className="pl-12 font-mono"
                          value={form.costNpr}
                          onChange={(e) => setForm((f) => ({ ...f, costNpr: e.target.value }))}
                        />
                      </div>
                    </Field>
                    <Field label="Supplier">
                      <Input
                        value={form.supplier}
                        onChange={(e) => setForm((f) => ({ ...f, supplier: e.target.value }))}
                      />
                    </Field>
                  </>
                )}
              </div>
            </section>

            {/* Inventory */}
            <section className="space-y-3">
              <h3 className="border-b border-line pb-1.5 text-xs font-semibold uppercase tracking-wide text-[#6f7578]">
                Inventory
              </h3>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field
                  label="Quantity on hand"
                  hint={editingRow ? 'Use Stock movement to change' : undefined}
                >
                  {editingRow ? (
                    <div className="flex h-9 items-center rounded-md border border-line bg-mist px-3 font-mono text-sm">
                      {editingRow.qtyOnHand}
                    </div>
                  ) : (
                    <Input
                      type="number"
                      min={0}
                      className="font-mono"
                      value={form.qtyOnHand}
                      onChange={(e) => setForm((f) => ({ ...f, qtyOnHand: e.target.value }))}
                    />
                  )}
                </Field>
                <Field label="Low-stock threshold">
                  <Input
                    type="number"
                    min={0}
                    className="font-mono"
                    value={form.minStock}
                    onChange={(e) => setForm((f) => ({ ...f, minStock: e.target.value }))}
                  />
                </Field>
                <div className="flex items-center gap-3 pt-6 sm:pt-8">
                  <Switch
                    id="product-featured"
                    checked={form.featured}
                    onCheckedChange={(v) => setForm((f) => ({ ...f, featured: v }))}
                  />
                  <label htmlFor="product-featured" className="text-sm font-medium text-ink">
                    Featured
                  </label>
                </div>
              </div>
            </section>

            {/* Compatibility */}
            <section className="space-y-3">
              <h3 className="border-b border-line pb-1.5 text-xs font-semibold uppercase tracking-wide text-[#6f7578]">
                Compatibility
              </h3>
              <p className="text-xs text-[#6f7578]">Fits motorcycles — tap to toggle.</p>
              {motoError ? (
                <div className="flex items-center justify-between gap-2 rounded-md border border-bad/30 bg-bad/5 p-2 text-xs text-bad">
                  <span>{motoError}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-9"
                    onClick={() => setMotoAttempt((a) => a + 1)}
                  >
                    Retry
                  </Button>
                </div>
              ) : motoOptions === null ? (
                <div className="flex flex-wrap gap-2" aria-busy="true" aria-label="Loading motorcycles">
                  {['w-24', 'w-32', 'w-20', 'w-28', 'w-24'].map((w, i) => (
                    <span key={i} className={cn('h-7 animate-pulse rounded-full bg-black/5', w)} />
                  ))}
                </div>
              ) : motoOptions.length === 0 ? (
                <p className="text-xs text-[#6f7578]">No motorcycles in the catalog yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {motoOptions.map((m) => {
                    const on = form.compatibleWith.includes(m.slug);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleCompat(m.slug)}
                        className={cn(
                          'rounded-full border px-3 py-1 text-xs transition',
                          on
                            ? 'border-ink bg-ink text-white'
                            : 'border-line bg-white text-[#334650] hover:bg-mist',
                        )}
                      >
                        {m.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              className="min-h-11 bg-accent-brand text-white hover:bg-accent-deep"
              onClick={() => void handleSave()}
              disabled={saving}
            >
              {saving && <InlineSpinner />} {editing === 'new' ? 'Create product' : 'Save changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
