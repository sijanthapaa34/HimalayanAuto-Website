'use client';

// Motorcycle stock manager — unit-level inventory for the dealership dashboard.
// Lists physical units (catalog chain brand → model → variant resolved server-side),
// creates new units in one call, and exposes the full stock lifecycle per unit.

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Bike,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import {
  AdminEmpty,
  AdminSection,
  ConfirmButton,
  Field,
  InlineSpinner,
  MetaBadge,
  TableSkeleton,
} from '@/components/dashboard/shared';
import { customerService, motorcycleService } from '@/lib/backend/services';
import { ApiError, type NormalizedPage } from '@/lib/backend/client';
import { MC_TRANSITIONS, mcStatusMeta } from '@/lib/backend/labels';
import type {
  CreateMotorcycleRequest,
  CustomerResponse,
  MotorcycleListResponse,
  MotorcycleResponse,
  MotorcycleStatus,
  ReserveMotorcycleRequest,
} from '@/lib/backend/types';
import { useApp } from '@/components/providers/AppProvider';
import { formatDateTime, formatNpr, formatDate, todayIso } from '@/lib/format';

// ─── Constants ────────────────────────────────────────────────────────────

const PAGE_SIZE = 10;

/** The 13 serialized MotorcycleStatus values (mirrors the backend enum). */
const ALL_MC_STATUSES: MotorcycleStatus[] = [
  'ORDERED',
  'IN_TRANSIT',
  'RECEIVED',
  'INSPECTED',
  'AVAILABLE',
  'RESERVED',
  'SOLD',
  'DELIVERED',
  'DAMAGED',
  'RETURNED',
  'OUTSIDER',
  'DISCONTINUED',
  'WRITTEN_OFF',
];

const SPEC_GROUPS = ['ENGINE', 'CHASSIS', 'DIMENSIONS', 'ELECTRICAL', 'OTHER'] as const;
type SpecGroup = (typeof SPEC_GROUPS)[number];

const STATUS_SENTINEL = 'ALL';

type DetailMutate = (
  key: string,
  fn: () => Promise<unknown>,
  successMsg: string,
  opts?: { skipReload?: boolean },
) => Promise<boolean>;

// ─── Small shared pieces ──────────────────────────────────────────────────

function AlertCard({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#92453e]/30 bg-[#92453e]/5 px-4 py-3">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#92453e]" />
        <div>
          <p className="text-sm font-medium text-[#92453e]">Something went wrong</p>
          <p className="text-sm text-[#6f7578]">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="shrink-0 border-[#92453e]/40 text-[#92453e] hover:bg-[#92453e]/10 hover:text-[#92453e]"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </Button>
      )}
    </div>
  );
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-[#b8c8cf]/60 py-2 last:border-0">
      <span className="shrink-0 text-xs font-medium uppercase tracking-wide text-[#6f7578]">{label}</span>
      <span className="min-w-0 text-right text-sm text-[#1a1b1c]">{children}</span>
    </div>
  );
}

// ─── Create dialog ────────────────────────────────────────────────────────

interface SpecRow {
  key: string;
  value: string;
  unit: string;
  group: SpecGroup;
}

interface CreateFormState {
  brandName: string;
  modelName: string;
  modelYear: string;
  displacement: string;
  category: string;
  warranty: string;
  modelDescription: string;
  variantName: string;
  color: string;
  colorHex: string;
  priceNpr: string;
  engineNo: string;
  vin: string;
  regNo: string;
  purchaseDate: string;
  costPrice: string;
  sellingPrice: string;
  notes: string;
}

function emptyCreateForm(): CreateFormState {
  return {
    brandName: '',
    modelName: '',
    modelYear: String(new Date().getFullYear()),
    displacement: '',
    category: '',
    warranty: '',
    modelDescription: '',
    variantName: '',
    color: '',
    colorHex: '#334650',
    priceNpr: '',
    engineNo: '',
    vin: '',
    regNo: '',
    purchaseDate: todayIso(),
    costPrice: '',
    sellingPrice: '',
    notes: '',
  };
}

function MotorcycleCreateDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreated: () => void;
}) {
  // The form state lives in `UnitCreateForm`, which is only mounted while the
  // dialog is open — so every open starts from a clean, freshly-initialised form.
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl font-semibold text-[#1a1b1c]">Add motorcycle unit</DialogTitle>
          <DialogDescription>
            Registers the brand → model → variant catalog chain (existing names are reused) and adds one physical
            unit to stock.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <UnitCreateForm
            onDone={() => {
              onCreated();
              onOpenChange(false);
            }}
            onCancel={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function UnitCreateForm({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [form, setForm] = useState<CreateFormState>(emptyCreateForm);
  const [specs, setSpecs] = useState<SpecRow[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const sellingPriceTouched = useRef(false);

  const patchForm = (patch: Partial<CreateFormState>) => setForm((f) => ({ ...f, ...patch }));

  const addSpec = () => setSpecs((rows) => [...rows, { key: '', value: '', unit: '', group: 'ENGINE' }]);
  const removeSpec = (index: number) => setSpecs((rows) => rows.filter((_, i) => i !== index));
  const patchSpec = (index: number, patch: Partial<SpecRow>) =>
    setSpecs((rows) => rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    const brandName = form.brandName.trim();
    const modelName = form.modelName.trim();
    const variantName = form.variantName.trim();
    const color = form.color.trim();
    const engineNo = form.engineNo.trim();
    const vin = form.vin.trim().toUpperCase();
    const purchaseDate = form.purchaseDate.trim();
    const modelYear = Number(form.modelYear);
    const displacement = Number(form.displacement);
    const priceNpr = Number(form.priceNpr);
    const costPrice = Number(form.costPrice);

    if (!brandName) {
      setFormError('Brand name is required.');
      return;
    }
    if (!modelName) {
      setFormError('Model name is required.');
      return;
    }
    if (!Number.isInteger(modelYear) || modelYear < 1990 || modelYear > 2100) {
      setFormError('Model year must be a valid year (1990–2100).');
      return;
    }
    if (!Number.isFinite(displacement) || displacement <= 0) {
      setFormError('Displacement must be a positive number of cubic centimetres.');
      return;
    }
    if (!variantName) {
      setFormError('Variant name is required.');
      return;
    }
    if (!color) {
      setFormError('Colour is required for public display.');
      return;
    }
    if (!Number.isFinite(priceNpr) || priceNpr <= 0) {
      setFormError('Variant price (NPR) must be a positive number.');
      return;
    }
    if (!engineNo) {
      setFormError('Engine number is required and must be unique per unit.');
      return;
    }
    if (!vin) {
      setFormError('VIN is required and must be unique per unit.');
      return;
    }
    if (vin.length > 17) {
      setFormError('VIN must be at most 17 characters.');
      return;
    }
    if (!purchaseDate) {
      setFormError('Purchase date is required.');
      return;
    }
    if (!Number.isFinite(costPrice) || costPrice <= 0) {
      setFormError('Cost price must be a positive number.');
      return;
    }

    const cleanSpecs = specs
      .filter((s) => s.key.trim() && s.value.trim())
      .map((s, i) => ({
        key: s.key.trim(),
        value: s.value.trim(),
        ...(s.unit.trim() ? { unit: s.unit.trim() } : {}),
        group: s.group,
        displayOrder: i + 1,
      }));

    const payload: CreateMotorcycleRequest = {
      brand: { name: brandName },
      model: {
        name: modelName,
        modelYear,
        displacement,
        ...(form.category.trim() ? { category: form.category.trim() } : {}),
        ...(form.warranty.trim() ? { warranty: form.warranty.trim() } : {}),
        ...(form.modelDescription.trim() ? { description: form.modelDescription.trim() } : {}),
      },
      variant: {
        name: variantName,
        color,
        ...(form.colorHex ? { colorHex: form.colorHex } : {}),
        priceNpr,
        ...(cleanSpecs.length > 0 ? { specifications: cleanSpecs } : {}),
      },
      motorcycle: {
        engineNo,
        vin,
        ...(form.regNo.trim() ? { regNo: form.regNo.trim() } : {}),
        modelYear,
        purchaseDate,
        costPrice,
        ...(form.sellingPrice.trim() ? { sellingPrice: Number(form.sellingPrice) } : {}),
        ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
      },
    };

    setSubmitting(true);
    try {
      const created = await motorcycleService.create(payload);
      toast.success(`Unit ${created.stockId} added to stock`);
      onDone();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Could not add the unit — please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
      {/* Brand */}
      <section className="space-y-3">
        <h3 className="font-serif text-sm font-semibold uppercase tracking-wide text-[#334650]">Brand</h3>
        <Field label="Brand name" required hint="Free text — an existing brand name reuses that catalog entry.">
          <Input
            placeholder="CFMoto"
            value={form.brandName}
            onChange={(e) => patchForm({ brandName: e.target.value })}
            required
          />
        </Field>
      </section>

      <Separator className="bg-[#b8c8cf]" />

      {/* Model */}
      <section className="space-y-3">
        <h3 className="font-serif text-sm font-semibold uppercase tracking-wide text-[#334650]">Model</h3>
        <Field label="Model name" required>
          <Input
            placeholder="450MT"
            value={form.modelName}
            onChange={(e) => patchForm({ modelName: e.target.value })}
            required
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Model year" required>
            <Input
              type="number"
              min={1990}
              max={2100}
              className="font-mono"
              value={form.modelYear}
              onChange={(e) => patchForm({ modelYear: e.target.value })}
              required
            />
          </Field>
          <Field label="Displacement (cc)" required>
            <Input
              type="number"
              min={1}
              className="font-mono"
              placeholder="449"
              value={form.displacement}
              onChange={(e) => patchForm({ displacement: e.target.value })}
              required
            />
          </Field>
          <Field label="Category" hint="e.g. SUPERSPORT / ADVENTURE / NAKED">
            <Input
              placeholder="ADVENTURE"
              value={form.category}
              onChange={(e) => patchForm({ category: e.target.value })}
            />
          </Field>
        </div>
        <Field label="Warranty">
          <Input
            placeholder="2 years / 30,000 km"
            value={form.warranty}
            onChange={(e) => patchForm({ warranty: e.target.value })}
          />
        </Field>
        <Field label="Description">
          <Textarea
            rows={2}
            placeholder="Marketing-facing model description…"
            value={form.modelDescription}
            onChange={(e) => patchForm({ modelDescription: e.target.value })}
          />
        </Field>
      </section>

      <Separator className="bg-[#b8c8cf]" />

      {/* Variant */}
      <section className="space-y-3">
        <h3 className="font-serif text-sm font-semibold uppercase tracking-wide text-[#334650]">Variant</h3>
        <Field label="Variant name" required>
          <Input
            placeholder="Trail Edition"
            value={form.variantName}
            onChange={(e) => patchForm({ variantName: e.target.value })}
            required
          />
        </Field>
        <div className="grid items-start gap-3 sm:grid-cols-[1fr_6rem_1fr]">
          <Field label="Colour" required hint="Used on the public website.">
            <Input
              placeholder="Zephyr Blue"
              value={form.color}
              onChange={(e) => patchForm({ color: e.target.value })}
              required
            />
          </Field>
          <Field label="Swatch">
            <Input
              type="color"
              className="h-10 w-full cursor-pointer p-1"
              value={form.colorHex}
              onChange={(e) => patchForm({ colorHex: e.target.value })}
            />
          </Field>
          <Field label="Price (NPR)" required hint="Mirrored into the unit's selling price below.">
            <Input
              type="number"
              min={1}
              className="font-mono"
              placeholder="1269900"
              value={form.priceNpr}
              onChange={(e) => {
                patchForm({ priceNpr: e.target.value });
                if (!sellingPriceTouched.current) patchForm({ sellingPrice: e.target.value });
              }}
              required
            />
          </Field>
        </div>
      </section>

      {/* Specifications */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-serif text-sm font-semibold uppercase tracking-wide text-[#334650]">
            Specifications
          </h3>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addSpec}
            className="border-[#b8c8cf] text-[#334650]"
          >
            <Plus className="h-3.5 w-3.5" /> Add row
          </Button>
        </div>
        {specs.length === 0 && (
          <p className="text-xs text-[#6f7578]">
            Optional — engine, chassis, dimensions and electrical specs shown on the model page. Display order is
            assigned automatically.
          </p>
        )}
        <div className="space-y-2">
          {specs.map((spec, i) => (
            <div
              key={i}
              className="grid grid-cols-2 items-end gap-2 rounded-md border border-[#b8c8cf] bg-[#eff0f1]/40 p-3 sm:grid-cols-[1fr_1fr_5.5rem_9rem_2.25rem]"
            >
              <Field label="Key">
                <Input
                  className="h-9"
                  placeholder="Engine type"
                  value={spec.key}
                  onChange={(e) => patchSpec(i, { key: e.target.value })}
                />
              </Field>
              <Field label="Value">
                <Input
                  className="h-9"
                  placeholder="Parallel twin, liquid-cooled"
                  value={spec.value}
                  onChange={(e) => patchSpec(i, { value: e.target.value })}
                />
              </Field>
              <Field label="Unit">
                <Input
                  className="h-9"
                  placeholder="cc"
                  value={spec.unit}
                  onChange={(e) => patchSpec(i, { unit: e.target.value })}
                />
              </Field>
              <Field label="Group">
                <Select value={spec.group} onValueChange={(v) => patchSpec(i, { group: v as SpecGroup })}>
                  <SelectTrigger className="h-9 w-full bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SPEC_GROUPS.map((g) => (
                      <SelectItem key={g} value={g}>
                        {g}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Remove specification"
                onClick={() => removeSpec(i)}
                className="mb-0.5 text-[#92453e] hover:bg-[#92453e]/10 hover:text-[#92453e]"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      </section>

      <Separator className="bg-[#b8c8cf]" />

      {/* Unit stock */}
      <section className="space-y-3">
        <h3 className="font-serif text-sm font-semibold uppercase tracking-wide text-[#334650]">Unit stock</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Engine number" required hint="Must be unique.">
            <Input
              className="font-mono"
              placeholder="MM5E1234567"
              value={form.engineNo}
              onChange={(e) => patchForm({ engineNo: e.target.value })}
              required
            />
          </Field>
          <Field label="VIN" required hint="17 characters max — must be unique.">
            <Input
              className="font-mono"
              maxLength={17}
              placeholder="L8XCKE12XXXXXXXXX"
              value={form.vin}
              onChange={(e) => patchForm({ vin: e.target.value })}
              required
            />
          </Field>
          <Field label="Registration no" hint="Leave blank for unregistered stock.">
            <Input
              className="font-mono"
              placeholder="BA 2 PA 1234"
              value={form.regNo}
              onChange={(e) => patchForm({ regNo: e.target.value })}
            />
          </Field>
          <Field label="Model year (reused)">
            <Input className="font-mono" value={form.modelYear || '—'} disabled />
          </Field>
          <Field label="Purchase date" required>
            <Input
              type="date"
              value={form.purchaseDate}
              onChange={(e) => patchForm({ purchaseDate: e.target.value })}
              required
            />
          </Field>
          <Field label="Cost price (NPR)" required>
            <Input
              type="number"
              min={1}
              className="font-mono"
              placeholder="985000"
              value={form.costPrice}
              onChange={(e) => patchForm({ costPrice: e.target.value })}
              required
            />
          </Field>
          <Field label="Selling price (NPR)" hint="Prefilled from the variant price.">
            <Input
              type="number"
              min={0}
              className="font-mono"
              value={form.sellingPrice}
              onChange={(e) => {
                sellingPriceTouched.current = true;
                patchForm({ sellingPrice: e.target.value });
              }}
            />
          </Field>
        </div>
        <Field label="Notes">
          <Textarea
            rows={2}
            placeholder="Internal handling notes for this unit…"
            value={form.notes}
            onChange={(e) => patchForm({ notes: e.target.value })}
          />
        </Field>
      </section>

      <DialogFooter className="items-center gap-3">
        {formError && (
          <p className="mr-auto max-w-sm text-sm font-medium text-[#92453e]" role="alert">
            {formError}
          </p>
        )}
        <Button type="button" variant="outline" disabled={submitting} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={submitting}
          className="bg-[#3681a6] text-white hover:bg-[#2b6a8a]"
        >
          {submitting && <InlineSpinner />} Add unit
        </Button>
      </DialogFooter>
    </form>
  );
}

// ─── Detail sheet actions ─────────────────────────────────────────────────

function StatusAdvanceBlock({
  detail,
  busy,
  onMutate,
}: {
  detail: MotorcycleResponse;
  busy: string | null;
  onMutate: DetailMutate;
}) {
  const transitions = MC_TRANSITIONS[detail.status] ?? [];
  const [next, setNext] = useState('');
  const [reason, setReason] = useState('');

  const advance = async () => {
    if (!next) return;
    const target = next as MotorcycleStatus;
    const ok = await onMutate(
      'status',
      () =>
        motorcycleService.updateStatus(detail.id, {
          newStatus: next,
          ...(reason.trim() ? { reason: reason.trim() } : {}),
        }),
      `Status advanced to ${mcStatusMeta(target).label}`,
    );
    if (ok) {
      setNext('');
      setReason('');
    }
  };

  if (transitions.length === 0) {
    return (
      <p className="rounded-md border border-[#b8c8cf] bg-[#eff0f1]/50 px-3 py-2 text-xs text-[#6f7578]">
        No manual status transitions from{' '}
        <span className="font-medium text-[#334650]">{mcStatusMeta(detail.status).label}</span> — reserved and sold
        units move through the sales desk.
      </p>
    );
  }

  return (
    <div className="space-y-2 rounded-md border border-[#b8c8cf] bg-[#eff0f1]/40 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={next} onValueChange={setNext}>
          <SelectTrigger className="h-9 w-[180px] bg-white">
            <SelectValue placeholder="Advance status…" />
          </SelectTrigger>
          <SelectContent>
            {transitions.map((s) => (
              <SelectItem key={s} value={s}>
                {mcStatusMeta(s).label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          className="h-9 min-w-[150px] flex-1 bg-white"
          placeholder="Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <Button
          size="sm"
          disabled={!next || busy !== null}
          onClick={() => void advance()}
          className="bg-[#3681a6] text-white hover:bg-[#2b6a8a]"
        >
          {busy === 'status' && <InlineSpinner />} Advance
        </Button>
      </div>
      <p className="text-[11px] text-[#6f7578]">
        Only transitions allowed by the stock lifecycle are offered; the backend rejects anything else.
      </p>
    </div>
  );
}

function SellPriceAction({
  detail,
  busy,
  onMutate,
}: {
  detail: MotorcycleResponse;
  busy: string | null;
  onMutate: DetailMutate;
}) {
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Reset from the current unit every time the dialog opens (event handler, not effect).
  const handleOpenChange = (v: boolean) => {
    if (v) {
      setPrice(detail.sellingPrice != null ? String(detail.sellingPrice) : '');
      setReason('');
      setError(null);
    }
    setOpen(v);
  };

  const submit = async () => {
    const n = Number(price);
    if (!price.trim() || !Number.isFinite(n) || n <= 0) {
      setError('Enter a valid selling price in NPR.');
      return;
    }
    const ok = await onMutate(
      'sell-price',
      () =>
        motorcycleService.updateSellPrice(detail.id, {
          sellPrice: n,
          ...(reason.trim() ? { reason: reason.trim() } : {}),
        }),
      'Selling price updated',
    );
    if (ok) setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="border-[#b8c8cf] text-[#334650]">
          Edit sell price
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle className="font-serif text-lg font-semibold text-[#1a1b1c]">Edit sell price</DialogTitle>
          <DialogDescription>
            {detail.stockId} — current:{' '}
            <span className="font-mono">
              {detail.sellingPrice != null ? formatNpr(detail.sellingPrice) : 'not set'}
            </span>
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Field label="New selling price (NPR)" required>
            <Input
              type="number"
              min={1}
              className="font-mono"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </Field>
          <Field label="Reason">
            <Input
              placeholder="e.g. 2026 price revision"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          {error && (
            <p className="text-sm font-medium text-[#92453e]" role="alert">
              {error}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button
            onClick={() => void submit()}
            disabled={busy !== null}
            className="bg-[#3681a6] text-white hover:bg-[#2b6a8a]"
          >
            {busy === 'sell-price' && <InlineSpinner />} Save price
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ReserveAction({
  detail,
  busy,
  onMutate,
}: {
  detail: MotorcycleResponse;
  busy: string | null;
  onMutate: DetailMutate;
}) {
  const [open, setOpen] = useState(false);
  const [customers, setCustomers] = useState<CustomerResponse[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [depositAmount, setDepositAmount] = useState('');
  const [depositMethod, setDepositMethod] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadCustomers = () => {
    setLoadingCustomers(true);
    customerService
      .list({ size: 50 })
      .then((res) => setCustomers(res.content))
      .catch((err: unknown) =>
        setError(err instanceof ApiError ? err.message : 'Could not load customers.'),
      )
      .finally(() => setLoadingCustomers(false));
  };

  // Reset + fetch the customer list every time the dialog opens.
  const handleOpenChange = (v: boolean) => {
    if (v) {
      setCustomerId('');
      setDepositAmount('');
      setDepositMethod('');
      setError(null);
      loadCustomers();
    }
    setOpen(v);
  };

  const submit = async () => {
    if (!customerId) {
      setError('Choose the customer reserving this unit.');
      return;
    }
    const dep = depositAmount.trim() ? Number(depositAmount) : undefined;
    if (dep !== undefined && (!Number.isFinite(dep) || dep < 0)) {
      setError('Deposit amount must be a positive number.');
      return;
    }
    const body: ReserveMotorcycleRequest = {
      customerId,
      ...(dep !== undefined ? { depositAmount: dep } : {}),
      ...(depositMethod.trim() ? { depositMethod: depositMethod.trim() } : {}),
    };
    const ok = await onMutate(
      'reserve',
      () => motorcycleService.reserve(detail.id, body),
      'Unit reserved for customer',
    );
    if (ok) setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="border-[#a18347]/50 text-[#7d6436] hover:bg-[#a18347]/10 hover:text-[#7d6436]">
          Reserve
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle className="font-serif text-lg font-semibold text-[#1a1b1c]">Reserve unit</DialogTitle>
          <DialogDescription>
            Place a customer hold on {detail.stockId} (status becomes Reserved).
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Field label="Customer" required>
            <Select value={customerId} onValueChange={setCustomerId}>
              <SelectTrigger className="w-full bg-white">
                <SelectValue placeholder={loadingCustomers ? 'Loading customers…' : 'Choose customer'} />
              </SelectTrigger>
              <SelectContent>
                {customers.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} — {c.phone}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Deposit amount (NPR)">
              <Input
                type="number"
                min={0}
                className="font-mono"
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
              />
            </Field>
            <Field label="Deposit method">
              <Input
                placeholder="CASH / BANK_TRANSFER / CHEQUE"
                value={depositMethod}
                onChange={(e) => setDepositMethod(e.target.value)}
              />
            </Field>
          </div>
          {error && (
            <p className="text-sm font-medium text-[#92453e]" role="alert">
              {error}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button
            onClick={() => void submit()}
            disabled={busy !== null}
            className="bg-[#3681a6] text-white hover:bg-[#2b6a8a]"
          >
            {busy === 'reserve' && <InlineSpinner />} Reserve unit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ReleaseAction({
  detail,
  busy,
  onMutate,
}: {
  detail: MotorcycleResponse;
  busy: string | null;
  onMutate: DetailMutate;
}) {
  return (
    <ConfirmButton
      title="Release reservation"
      description={`Free ${detail.stockId} from its customer hold? The unit returns to Available.`}
      confirmLabel="Release reservation"
      destructive={false}
      onConfirm={async () => {
        await onMutate(
          'release',
          () => motorcycleService.releaseReservation(detail.id),
          'Reservation released',
        );
      }}
      trigger={
        <Button
          variant="outline"
          size="sm"
          disabled={busy !== null}
          className="border-[#a18347]/50 text-[#7d6436] hover:bg-[#a18347]/10 hover:text-[#7d6436]"
        >
          {busy === 'release' && <InlineSpinner />} Release reservation
        </Button>
      }
    />
  );
}

function EditUnitAction({
  detail,
  busy,
  onMutate,
}: {
  detail: MotorcycleResponse;
  busy: string | null;
  onMutate: DetailMutate;
}) {
  const [open, setOpen] = useState(false);
  const [color, setColor] = useState('');
  const [regNo, setRegNo] = useState('');
  const [notes, setNotes] = useState('');
  const [published, setPublished] = useState(detail.isPricePublished);
  const [error, setError] = useState<string | null>(null);

  // Reset from the current unit every time the dialog opens (event handler, not effect).
  const handleOpenChange = (v: boolean) => {
    if (v) {
      setColor(detail.color ?? '');
      setRegNo(detail.regNo ?? '');
      setNotes(detail.notes ?? '');
      setPublished(detail.isPricePublished);
      setError(null);
    }
    setOpen(v);
  };

  const submit = async () => {
    const ok = await onMutate(
      'edit-unit',
      () =>
        motorcycleService.update(detail.id, {
          ...(color.trim() ? { color: color.trim() } : {}),
          ...(regNo.trim() ? { regNo: regNo.trim() } : {}),
          ...(notes.trim() ? { notes: notes.trim() } : {}),
          isPricePublished: published,
        }),
      'Unit details updated',
    );
    if (ok) setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="border-[#b8c8cf] text-[#334650]">
          Edit unit
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="font-serif text-lg font-semibold text-[#1a1b1c]">Edit unit</DialogTitle>
          <DialogDescription>Fields the backend accepts for an existing unit.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Field label="Colour">
            <Input value={color} onChange={(e) => setColor(e.target.value)} placeholder="Zephyr Blue" />
          </Field>
          <Field label="Registration no">
            <Input className="font-mono" value={regNo} onChange={(e) => setRegNo(e.target.value)} placeholder="BA 2 PA 1234" />
          </Field>
          <Field label="Notes">
            <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <div className="flex items-center justify-between rounded-md border border-[#b8c8cf] px-3 py-2.5">
            <div>
              <p className="text-sm font-medium text-[#1a1b1c]">Publish price publicly</p>
              <p className="text-xs text-[#6f7578]">Show the selling price on the public website.</p>
            </div>
            <Switch checked={published} onCheckedChange={setPublished} aria-label="Publish price publicly" />
          </div>
          {error && (
            <p className="text-sm font-medium text-[#92453e]" role="alert">
              {error}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button
            onClick={() => void submit()}
            disabled={busy !== null}
            className="bg-[#3681a6] text-white hover:bg-[#2b6a8a]"
          >
            {busy === 'edit-unit' && <InlineSpinner />} Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteUnitAction({
  detail,
  busy,
  onMutate,
  onClose,
}: {
  detail: MotorcycleResponse;
  busy: string | null;
  onMutate: DetailMutate;
  onClose: () => void;
}) {
  const blocked = detail.status === 'SOLD' || detail.status === 'DELIVERED';
  return (
    <div className="flex flex-col gap-1">
      <ConfirmButton
        title="Delete unit"
        description={`Permanently remove ${detail.stockId} from stock? This cannot be undone.`}
        confirmLabel="Delete unit"
        onConfirm={async () => {
          const ok = await onMutate(
            'delete',
            () => motorcycleService.remove(detail.id),
            'Unit deleted',
            { skipReload: true },
          );
          if (ok) onClose();
        }}
        trigger={
          <Button
            variant="outline"
            size="sm"
            disabled={blocked || busy !== null}
            className="border-[#92453e]/40 text-[#92453e] hover:bg-[#92453e]/10 hover:text-[#92453e]"
          >
            {busy === 'delete' && <InlineSpinner />} Delete
          </Button>
        }
      />
      {blocked && (
        <p className="text-xs text-[#6f7578]">Sold and delivered units are blocked from deletion by the backend.</p>
      )}
    </div>
  );
}

// ─── Detail sheet ─────────────────────────────────────────────────────────

function MotorcycleDetailSheet({
  motoId,
  open,
  onOpenChange,
  canManageStock,
  canSell,
  onMutated,
}: {
  motoId: string | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  canManageStock: boolean;
  canSell: boolean;
  onMutated: () => void;
}) {
  const [detail, setDetail] = useState<MotorcycleResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!motoId) return;
    setLoading(true);
    setError(null);
    try {
      setDetail(await motorcycleService.get(motoId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load unit details.');
    } finally {
      setLoading(false);
    }
  }, [motoId]);

  useEffect(() => {
    if (open && motoId) {
      void reload();
    } else {
      setDetail(null);
      setError(null);
    }
  }, [open, motoId, reload]);

  const mutate: DetailMutate = async (key, fn, successMsg, opts) => {
    setBusy(key);
    try {
      await fn();
      toast.success(successMsg);
      if (!opts?.skipReload) await reload();
      onMutated();
      return true;
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Request failed — please try again.');
      return false;
    } finally {
      setBusy(null);
    }
  };

  const meta = detail ? mcStatusMeta(detail.status) : null;
  const showActions = canManageStock || canSell;
  // Backend mapper currently always sends `events: null` (contract note in types.ts).
  const events = detail ? [...(detail.events ?? [])].sort((a, b) => (a.occurredAt < b.occurredAt ? 1 : -1)) : [];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 sm:max-w-[560px]">
        <SheetTitle className="sr-only">Motorcycle unit details</SheetTitle>
        {loading ? (
          <div className="flex-1 space-y-3 p-6">
            <TableSkeleton rows={8} />
          </div>
        ) : error || !detail || !meta ? (
          <div className="p-6">
            <AlertCard message={error ?? 'Unit not found.'} onRetry={() => void reload()} />
          </div>
        ) : (
          <>
            <SheetHeader className="border-b border-[#b8c8cf] px-6 py-5">
              <SheetTitle className="font-mono text-lg font-semibold text-[#1a1b1c]">{detail.stockId}</SheetTitle>
              <SheetDescription className="font-serif text-base font-semibold text-[#334650]">
                {[detail.modelName, detail.variantName, detail.brandName].filter(Boolean).join(' · ')}
              </SheetDescription>
              <div className="pt-1">
                <MetaBadge label={meta.label} tone={meta.tone} />
              </div>
            </SheetHeader>

            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
              {/* Fields grid */}
              <section>
                <DetailRow label="VIN">
                  <span className="break-all font-mono text-xs">{detail.vin}</span>
                </DetailRow>
                <DetailRow label="Engine no">
                  <span className="font-mono text-xs">{detail.engineNo}</span>
                </DetailRow>
                <DetailRow label="Reg no">{detail.regNo ?? '—'}</DetailRow>
                <DetailRow label="Model year">
                  <span className="font-mono">{detail.modelYear}</span>
                </DetailRow>
                <DetailRow label="Colour">
                  <span className="inline-flex items-center gap-2">
                    {detail.colorHex && (
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-[#b8c8cf]"
                        style={{ backgroundColor: detail.colorHex ?? undefined }}
                      />
                    )}
                    <span>{detail.color ?? '—'}</span>
                    {detail.colorHex && <span className="font-mono text-xs text-[#6f7578]">{detail.colorHex}</span>}
                  </span>
                </DetailRow>
                <DetailRow label="Purchase date">
                  <span className="font-mono">{formatDate(detail.purchaseDate)}</span>
                </DetailRow>
                <DetailRow label="Displacement">
                  {detail.displacement != null ? <span className="font-mono">{detail.displacement} cc</span> : '—'}
                </DetailRow>
                <DetailRow label="Warranty">{detail.warranty ?? '—'}</DetailRow>
                <DetailRow label="Cost price">
                  <span className="font-mono">{formatNpr(detail.costPrice)}</span>
                </DetailRow>
                <DetailRow label="Selling price">
                  <span className="font-mono">
                    {detail.sellingPrice != null ? formatNpr(detail.sellingPrice) : '—'}
                  </span>
                </DetailRow>
                <DetailRow label="Price visibility">
                  {detail.isPricePublished ? 'Published' : 'Hidden'}
                </DetailRow>
                <DetailRow label="Customer">
                  {detail.customerId ? <span className="font-mono text-xs">{detail.customerId}</span> : '—'}
                </DetailRow>
                <DetailRow label="Delivered at">
                  <span className="font-mono">{detail.deliveredAt ? formatDateTime(detail.deliveredAt) : '—'}</span>
                </DetailRow>
                <DetailRow label="Notes">
                  <span className="whitespace-pre-line">{detail.notes ?? '—'}</span>
                </DetailRow>
              </section>

              {showActions && (
                <section className="space-y-3">
                  <h3 className="font-serif text-sm font-semibold uppercase tracking-wide text-[#334650]">
                    Unit actions
                  </h3>
                  {canManageStock && (
                    <StatusAdvanceBlock key={detail.status} detail={detail} busy={busy} onMutate={mutate} />
                  )}
                  <div className="flex flex-wrap gap-2">
                    {canManageStock && <SellPriceAction detail={detail} busy={busy} onMutate={mutate} />}
                    {canSell && detail.status === 'AVAILABLE' && (
                      <ReserveAction detail={detail} busy={busy} onMutate={mutate} />
                    )}
                    {canSell && detail.status === 'RESERVED' && (
                      <ReleaseAction detail={detail} busy={busy} onMutate={mutate} />
                    )}
                    {canManageStock && <EditUnitAction detail={detail} busy={busy} onMutate={mutate} />}
                    {canManageStock && (
                      <DeleteUnitAction detail={detail} busy={busy} onMutate={mutate} onClose={() => onOpenChange(false)} />
                    )}
                  </div>
                </section>
              )}

              <Separator className="bg-[#b8c8cf]" />

              {/* Lifecycle timeline */}
              <section className="space-y-2">
                <h3 className="font-serif text-sm font-semibold uppercase tracking-wide text-[#334650]">
                  Lifecycle
                </h3>
                {events.length === 0 ? (
                  <p className="text-sm text-[#6f7578]">No recorded events yet.</p>
                ) : (
                  <div className="space-y-2">
                    {events.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-start justify-between gap-3 rounded-md border border-[#b8c8cf] bg-white px-3 py-2"
                      >
                        <div className="min-w-0 space-y-1">
                          <MetaBadge label={mcStatusMeta(ev.eventType).label} tone={mcStatusMeta(ev.eventType).tone} />
                          {ev.reason && <p className="text-xs text-[#6f7578]">{ev.reason}</p>}
                        </div>
                        <span className="shrink-0 font-mono text-xs text-[#6f7578]">
                          {formatDateTime(ev.occurredAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

// ─── Main module ──────────────────────────────────────────────────────────

export function MotorcyclesModule() {
  const { user } = useApp();
  const canManageStock = !!user?.roles.some((r) => r === 'ADMIN' || r === 'SERVICE');
  const canSell = !!user?.roles.some((r) => r === 'ADMIN' || r === 'SALES');

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(STATUS_SENTINEL);
  const [brandFilter, setBrandFilter] = useState(STATUS_SENTINEL);
  const [page, setPage] = useState(0);
  const [refreshTick, setRefreshTick] = useState(0);

  // Brand catalog for the toolbar filter
  const [brands, setBrands] = useState<Record<string, string>>({});

  // List state
  const [pageData, setPageData] = useState<NormalizedPage<MotorcycleListResponse> | null>(null);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  // Create dialog + detail sheet
  const [createOpen, setCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);

  // Debounced search (400ms) — param `search`
  useEffect(() => {
    const t = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(0);
    }, 400);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  // Brand slug → name map for the toolbar select
  useEffect(() => {
    let cancelled = false;
    motorcycleService
      .brands()
      .then((b) => {
        if (!cancelled) setBrands(b ?? {});
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const loadList = useCallback(async () => {
    setListLoading(true);
    setListError(null);
    try {
      const res = await motorcycleService.list({
        status: statusFilter === STATUS_SENTINEL ? undefined : statusFilter,
        brand: brandFilter === STATUS_SENTINEL ? undefined : brandFilter,
        search: search || undefined,
        page,
        size: PAGE_SIZE,
      });
      // Filters narrowed below the current page — snap back to the first page.
      if (res.content.length === 0 && page > 0 && res.totalElements > 0) {
        setPage(0);
        return;
      }
      setPageData(res);
    } catch (err) {
      setListError(err instanceof ApiError ? err.message : 'Could not load motorcycle units.');
    } finally {
      setListLoading(false);
    }
  }, [statusFilter, brandFilter, search, page, refreshTick]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const refreshList = useCallback(() => setRefreshTick((t) => t + 1), []);
  const openDetail = useCallback((id: string) => setDetailId(id), []);

  const total = pageData?.totalElements ?? 0;
  const pageSize = pageData?.size || PAGE_SIZE;
  const rangeFrom = total === 0 ? 0 : page * pageSize + 1;
  const rangeTo = Math.min((page + 1) * pageSize, total);

  return (
    <div className="space-y-5">
      <AdminSection
        title="Motorcycle stock"
        description="Every physical unit on the floor, in transit, or sold — with its full lifecycle."
      >
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <Input
            className="h-9 w-full sm:w-64"
            placeholder="Search model, VIN, stock ID…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(0); }}>
            <SelectTrigger className="h-9 w-[170px] bg-white">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={STATUS_SENTINEL}>All statuses</SelectItem>
              {ALL_MC_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {mcStatusMeta(s).label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={brandFilter} onValueChange={(v) => { setBrandFilter(v); setPage(0); }}>
            <SelectTrigger className="h-9 w-[160px] bg-white">
              <SelectValue placeholder="All brands" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={STATUS_SENTINEL}>All brands</SelectItem>
              {Object.entries(brands).map(([slug, name]) => (
                <SelectItem key={slug} value={slug}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {canManageStock && (
            <Button
              onClick={() => setCreateOpen(true)}
              className="ml-auto bg-[#3681a6] text-white hover:bg-[#2b6a8a]"
            >
              <Plus className="h-4 w-4" /> Add unit
            </Button>
          )}
        </div>

        {/* Content */}
        {listError ? (
          <AlertCard message={listError} onRetry={() => void loadList()} />
        ) : listLoading ? (
          <TableSkeleton rows={6} />
        ) : pageData && pageData.content.length === 0 ? (
          <AdminEmpty
            icon={Bike}
            title="No motorcycle units match"
            hint="Try adjusting the search, status or brand filters — or add a new unit to stock."
          />
        ) : pageData ? (
          <div className="overflow-hidden rounded-lg border border-[#b8c8cf] bg-white shadow-sm">
            <Table>
              <TableHeader>
                <TableRow className="bg-[#eff0f1]/60 hover:bg-[#eff0f1]/60">
                  <TableHead>Stock ID</TableHead>
                  <TableHead>Model</TableHead>
                  <TableHead>VIN</TableHead>
                  <TableHead>Reg no</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Selling price</TableHead>
                  <TableHead className="w-12">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageData.content.map((row) => {
                  const meta = mcStatusMeta(row.status);
                  return (
                    <TableRow
                      key={row.id}
                      onClick={() => openDetail(row.id)}
                      className="cursor-pointer hover:bg-[#eff0f1]/50"
                    >
                      <TableCell className="font-mono text-sm font-medium text-[#1a1b1c]">{row.stockId}</TableCell>
                      <TableCell>
                        <div className="font-medium text-[#1a1b1c]">{row.modelName}</div>
                        {row.color && <div className="text-xs text-[#6f7578]">{row.color}</div>}
                      </TableCell>
                      <TableCell className="max-w-[160px] truncate font-mono text-xs text-[#334650]" title={row.vin}>
                        {row.vin}
                      </TableCell>
                      <TableCell className="text-sm text-[#334650]">{row.regNo ?? '—'}</TableCell>
                      <TableCell>
                        <MetaBadge label={meta.label} tone={meta.tone} />
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm text-[#1a1b1c]">
                        {row.sellingPrice != null ? formatNpr(row.sellingPrice) : '—'}
                      </TableCell>
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Actions for ${row.stockId}`}
                              className="h-8 w-8 text-[#6f7578] hover:bg-[#eff0f1]"
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            <DropdownMenuItem onSelect={() => openDetail(row.id)}>Open details</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            {/* Pagination footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#b8c8cf] bg-[#eff0f1]/40 px-4 py-2.5">
              <p className="font-mono text-xs text-[#6f7578]">
                {rangeFrom}–{rangeTo} of {total} units
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0 || listLoading}
                  className="border-[#b8c8cf] text-[#334650]"
                >
                  <ChevronLeft className="h-4 w-4" /> Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={pageData.last || listLoading}
                  className="border-[#b8c8cf] text-[#334650]"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </AdminSection>

      {canManageStock && (
        <MotorcycleCreateDialog open={createOpen} onOpenChange={setCreateOpen} onCreated={refreshList} />
      )}
      <MotorcycleDetailSheet
        motoId={detailId}
        open={detailId !== null}
        onOpenChange={(v) => {
          if (!v) setDetailId(null);
        }}
        canManageStock={canManageStock}
        canSell={canSell}
        onMutated={refreshList}
      />
    </div>
  );
}
