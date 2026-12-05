'use client';

// ── Sales module ──────────────────────────────────────────────────────────────
// Invoices, POS checkout and payments (visible to ADMIN/SALES; the parent gates
// the tab). Every mutation goes through saleService / paymentService and
// refreshes both the detail sheet and the list. No invented endpoints.

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Banknote, ChevronDown, CircleAlert, PackageOpen, Plus, ReceiptText, ShoppingCart, Trash2 } from 'lucide-react';
import { ApiError, type NormalizedPage } from '@/lib/backend/client';
import { customerService, inventoryService, motorcycleService, paymentService, saleService, type SaleFilters } from '@/lib/backend/services';
import type { CreateSaleItemRequest, CustomerResponse, InventoryItemListResponse, InventoryItemType, MotorcycleListResponse, PaymentMethod, PaymentResponse, PaymentStatus, SaleResponse, SaleStatus, SaleSummary } from '@/lib/backend/types';
import { itemTypeLabel, paymentMethodLabel, paymentStatusMeta, saleStatusMeta } from '@/lib/backend/labels';
import {
  AdminEmpty, AdminSection, ConfirmButton, Field, InlineSpinner, MetaBadge, StatCard, TableSkeleton,
} from '@/components/dashboard/shared';
import { formatDate, formatDateTime, formatNpr, todayIso } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

const PAGE_SIZE = 10;
const ACCENT_BTN = 'bg-[#3681a6] text-white hover:bg-[#2b6a8a]';

const SALE_STATUSES: SaleStatus[] = ['DRAFT', 'INVOICED', 'PAID', 'PARTIAL', 'REFUNDED', 'CANCELLED'];
const PAYMENT_FILTERS: PaymentStatus[] = ['UNPAID', 'PENDING', 'CLEARED'];
const ITEM_TYPES: InventoryItemType[] = ['SPARE_PART', 'ACCESSORY'];
const PAY_METHODS: PaymentMethod[] = ['CASH', 'BANK_TRANSFER', 'CHEQUE', 'ESEWA', 'KHALTI', 'FONEPAY', 'FINANCE_COMPANY_DISBURSEMENT'];

// ── Small helpers ─────────────────────────────────────────────────────────────

function num(v: string): number {
  const n = Number.parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

function errText(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  if (e instanceof Error) return e.message;
  return 'Something went wrong — please try again.';
}

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}

function MoneyLine({ label, value, strong, warn }: { label: string; value: number; strong?: boolean; warn?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className={cn('text-xs text-[#6f7578]', strong && 'text-sm font-medium text-[#1a1b1c]')}>{label}</span>
      <span className={cn('font-mono tabular-nums text-sm text-[#1a1b1c]', strong && 'text-base font-semibold', warn && value > 0 && 'text-[#a18347]')}>
        {formatNpr(value)}
      </span>
    </div>
  );
}

/** Compact toolbar filter select — every list uses an `ALL` sentinel. */
function FilterSelect({ value, onChange, width, allLabel, options }: {
  value: string; onChange: (v: string) => void; width: string; allLabel: string; options: Array<[string, string]>;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={cn('h-9', width)}><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value="ALL">{allLabel}</SelectItem>
        {options.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

// ── Sale line rows (shared by New sale, POS checkout, Add item) ──────────────

interface LineRow {
  kind: 'MOTORCYCLE' | 'ITEM';
  motorcycleId: string;
  inventoryItemId: string;
  qty: string;
  unitPrice: string;
  lineDiscount: string;
}

function emptyRow(kind: LineRow['kind']): LineRow {
  return { kind, motorcycleId: '', inventoryItemId: '', qty: '1', unitPrice: '', lineDiscount: '' };
}

function rowGross(r: LineRow): number {
  const disc = r.lineDiscount.trim() === '' ? 0 : num(r.lineDiscount);
  return num(r.qty) * num(r.unitPrice) - disc;
}

/** Build a backend `CreateSaleItemRequest` from a form row; null when incomplete. */
function buildLine(row: LineRow, motorcycles: MotorcycleListResponse[], items: InventoryItemListResponse[]): CreateSaleItemRequest | null {
  const unitPrice = num(row.unitPrice);
  const disc = row.lineDiscount.trim() === '' ? undefined : num(row.lineDiscount);
  if (row.kind === 'MOTORCYCLE') {
    const mc = motorcycles.find((m) => m.id === row.motorcycleId);
    if (!mc || unitPrice < 0) return null;
    return { motorcycleId: mc.id, description: mc.color ? `${mc.modelName} (${mc.color})` : mc.modelName, qty: 1, unitPrice, ...(disc !== undefined ? { lineDiscount: disc } : {}) };
  }
  const item = items.find((it) => it.id === row.inventoryItemId);
  const qty = num(row.qty);
  if (!item || qty < 1 || unitPrice < 0) return null;
  return { inventoryItemId: item.id, itemSku: item.sku, description: item.size ? `${item.name} — ${item.size}` : item.name, qty, unitPrice, ...(disc !== undefined ? { lineDiscount: disc } : {}) };
}

interface SaleOptions {
  customers: CustomerResponse[];
  motorcycles: MotorcycleListResponse[];
  items: InventoryItemListResponse[];
  loading: boolean;
  error: string | null;
}

/** Pick-lists for the sale dialogs, fetched once the dialog opens.
 *  Call sites mount dialogs fresh with `open = true`, so `loading` starts true
 *  and is only flipped from promise callbacks (never inside the effect body). */
function useSaleOptions(open: boolean, withCustomers: boolean, withMotorcycles: boolean): SaleOptions {
  const [customers, setCustomers] = useState<CustomerResponse[]>([]);
  const [motorcycles, setMotorcycles] = useState<MotorcycleListResponse[]>([]);
  const [items, setItems] = useState<InventoryItemListResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    const jobs: Array<Promise<void>> = [inventoryService.list({ size: 50 }).then((p) => { if (alive) setItems(p.content); })];
    if (withCustomers) jobs.push(customerService.list({ size: 50 }).then((p) => { if (alive) setCustomers(p.content); }));
    if (withMotorcycles) jobs.push(motorcycleService.list({ size: 50 }).then((p) => { if (alive) setMotorcycles(p.content); }));
    Promise.all(jobs)
      .then(() => { if (alive) setLoading(false); })
      .catch((e: unknown) => {
        if (!alive) return;
        setError(errText(e));
        setLoading(false);
      });
    return () => { alive = false; };
  }, [open, withCustomers, withMotorcycles]);

  return { customers, motorcycles, items, loading, error };
}

function ItemLineRows({ rows, onRows, motorcycles, inventoryItems, allowMotorcycle, optionsLoading, minRows = 0 }: {
  rows: LineRow[]; onRows: (rows: LineRow[]) => void; motorcycles: MotorcycleListResponse[]; inventoryItems: InventoryItemListResponse[];
  allowMotorcycle: boolean; optionsLoading: boolean; minRows?: number;
}) {
  const patch = (idx: number, p: Partial<LineRow>) => {
    onRows(rows.map((r, i) => {
      if (i !== idx) return r;
      const next: LineRow = { ...r, ...p };
      if (p.kind && p.kind !== r.kind) return { ...next, motorcycleId: '', inventoryItemId: '', unitPrice: '', qty: '1', lineDiscount: '' };
      if (p.motorcycleId !== undefined) {
        const mc = motorcycles.find((m) => m.id === p.motorcycleId);
        next.unitPrice = mc?.sellingPrice != null ? String(mc.sellingPrice) : '';
      }
      if (p.inventoryItemId !== undefined) {
        const it = inventoryItems.find((x) => x.id === p.inventoryItemId);
        next.unitPrice = it ? String(it.sellingPrice) : '';
      }
      return next;
    }));
  };

  return (
    <div className="space-y-3">
      {rows.map((r, i) => (
        <div key={i} className="rounded-lg border border-[#b8c8cf] bg-white p-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wide text-[#6f7578]">Line {i + 1}</p>
            {rows.length > minRows && (
              <Button variant="ghost" size="icon" className="h-7 w-7 text-[#92453e]" aria-label="Remove line" onClick={() => onRows(rows.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
            )}
          </div>
          <div className="mt-2 grid gap-3 sm:grid-cols-12">
            {allowMotorcycle && (
              <Field label="Type" className="sm:col-span-4">
                <Select value={r.kind} onValueChange={(v) => patch(i, { kind: v as LineRow['kind'] })}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MOTORCYCLE">Motorcycle unit</SelectItem>
                    <SelectItem value="ITEM">Part or accessory</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            )}
            <Field label={r.kind === 'MOTORCYCLE' ? 'Motorcycle unit' : 'Part / accessory'} className={allowMotorcycle ? 'sm:col-span-8' : 'sm:col-span-12'}>
              {r.kind === 'MOTORCYCLE' ? (
                <Select value={r.motorcycleId} onValueChange={(v) => patch(i, { motorcycleId: v })}>
                  <SelectTrigger className="w-full"><SelectValue placeholder={optionsLoading ? 'Loading units…' : 'Choose a unit'} /></SelectTrigger>
                  <SelectContent>
                    {motorcycles.map((m) => <SelectItem key={m.id} value={m.id}>{`${m.stockId} — ${m.modelName} ${m.color ?? ''}`.trim()}</SelectItem>)}
                  </SelectContent>
                </Select>
              ) : (
                <Select value={r.inventoryItemId} onValueChange={(v) => patch(i, { inventoryItemId: v })}>
                  <SelectTrigger className="w-full"><SelectValue placeholder={optionsLoading ? 'Loading catalogue…' : 'Choose an item'} /></SelectTrigger>
                  <SelectContent>
                    {inventoryItems.map((it) => <SelectItem key={it.id} value={it.id}>{`${it.name}${it.size ? ` — ${it.size}` : ''}`}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
            </Field>
            <Field label="Qty" hint={r.kind === 'MOTORCYCLE' ? 'One unit per line' : undefined} className="sm:col-span-3">
              <Input type="number" min={1} value={r.kind === 'MOTORCYCLE' ? '1' : r.qty} disabled={r.kind === 'MOTORCYCLE'} onChange={(e) => patch(i, { qty: e.target.value })} />
            </Field>
            <Field label="Unit price (NPR)" className="sm:col-span-3"><Input type="number" min={0} placeholder="0" value={r.unitPrice} onChange={(e) => patch(i, { unitPrice: e.target.value })} /></Field>
            <Field label="Line discount (NPR)" className="sm:col-span-3"><Input type="number" min={0} placeholder="Optional" value={r.lineDiscount} onChange={(e) => patch(i, { lineDiscount: e.target.value })} /></Field>
            <div className="text-right sm:col-span-3">
              <p className="text-xs text-[#6f7578]">Line total</p>
              <p className="font-mono tabular-nums text-sm text-[#1a1b1c]">{formatNpr(Math.max(0, rowGross(r)), { withPrefix: false })}</p>
            </div>
          </div>
        </div>
      ))}
      <Button variant="outline" size="sm" onClick={() => onRows([...rows, emptyRow(allowMotorcycle ? 'MOTORCYCLE' : 'ITEM')])}>
        <Plus className="h-4 w-4" /> Add line
      </Button>
    </div>
  );
}

// ── New sale / POS checkout (one form, two modes) ─────────────────────────────

function SaleFormDialog({ mode, onClose, onCreated }: { mode: 'DRAFT' | 'POS'; onClose: () => void; onCreated: (sale: SaleResponse) => void }) {
  const opts = useSaleOptions(true, true, mode === 'DRAFT');
  const [customer, setCustomer] = useState('');
  const [walkInName, setWalkInName] = useState('');
  const [discount, setDiscount] = useState('');
  const [rows, setRows] = useState<LineRow[]>([emptyRow(mode === 'DRAFT' ? 'MOTORCYCLE' : 'ITEM')]);
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [amountPaid, setAmountPaid] = useState('');
  const [amountTouched, setAmountTouched] = useState(false);
  const [busy, setBusy] = useState(false);

  const subtotal = rows.reduce((acc, r) => acc + Math.max(0, rowGross(r)), 0);
  const discountVal = mode === 'DRAFT' && discount.trim() !== '' ? num(discount) : 0;
  // Mirror the backend's recalculate(): vat = taxable * 0.13, scale 2, HALF_UP.
  // Rounding to whole rupees here made the frontend total exceed the backend's
  // (e.g. 1,074 vs 1,073.50) and the payment was rejected as over-balance.
  const vat = Math.max(0, Math.round(0.13 * (subtotal - discountVal) * 100) / 100);
  const grandTotal = subtotal - discountVal + vat;

  // Keep POS "amount paid" in sync with the live grand total until edited.
  useEffect(() => {
    if (mode === 'POS' && !amountTouched) setAmountPaid(grandTotal > 0 ? String(grandTotal) : '');
  }, [mode, grandTotal, amountTouched]);

  async function submit() {
    if (mode === 'DRAFT') {
      if (customer === '') { toast.error('Choose a customer or pick “Walk-in”.'); return; }
      if (customer === 'WALK_IN' && walkInName.trim() === '') { toast.error('Enter the walk-in customer name.'); return; }
      if (discountVal < 0) { toast.error('Discount cannot be negative.'); return; }
      if (discountVal > subtotal) { toast.error('Discount cannot exceed the line subtotal.'); return; }
    } else if (num(amountPaid) <= 0) {
      toast.error('Enter the amount paid.');
      return;
    }
    const built: CreateSaleItemRequest[] = [];
    for (const r of rows) {
      const line = buildLine(r, opts.motorcycles, opts.items);
      if (!line) { toast.error('Every line needs an item, a quantity and a price.'); return; }
      built.push(line);
    }
    if (built.some((l) => l.unitPrice <= 0)) { toast.error('Every line needs a unit price above zero.'); return; }
    setBusy(true);
    try {
      if (mode === 'DRAFT') {
        const sale = await saleService.create({ ...(customer === 'WALK_IN' ? { customerName: walkInName.trim() } : { customerId: customer }), ...(discount.trim() !== '' ? { discount: discountVal } : {}), items: built });
        toast.success(`Draft sale created${sale.invoiceNo ? ` — ${sale.invoiceNo}` : ''}`);
        onCreated(sale);
      } else {
        const res = await saleService.checkout({ ...(customer !== '' ? { customerId: customer } : {}), items: built, paymentMethod: method, amountPaid: num(amountPaid) });
        toast.success('Sale invoiced + payment recorded', { description: `${paymentMethodLabel(res.payment.method)} · ${paymentStatusMeta(res.payment.status).label}` });
        onCreated(res.sale);
      }
    } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-[780px]">
        <DialogHeader>
          <DialogTitle className="font-serif">{mode === 'DRAFT' ? 'New sale' : 'POS checkout'}</DialogTitle>
          <DialogDescription>{mode === 'DRAFT' ? 'Build a draft sale — finalize later to issue the invoice number and deduct stock.' : 'Counter sale invoiced immediately with a single payment.'}</DialogDescription>
        </DialogHeader>
        {opts.error && <p className="text-xs text-[#92453e]">Could not load pick-lists: {opts.error}</p>}
        <Field label="Customer" hint={mode === 'POS' ? 'Leave empty for an anonymous walk-in' : undefined}>
          <Select value={customer} onValueChange={setCustomer}>
            <SelectTrigger className="w-full"><SelectValue placeholder={opts.loading ? 'Loading customers…' : mode === 'DRAFT' ? 'Choose customer or walk-in' : 'Walk-in — no customer record'} /></SelectTrigger>
            <SelectContent>
              {opts.customers.map((c) => <SelectItem key={c.id} value={c.id}>{`${c.name} · ${c.phone}`}</SelectItem>)}
              {mode === 'DRAFT' && <SelectItem value="WALK_IN">Walk-in (enter name)</SelectItem>}
            </SelectContent>
          </Select>
        </Field>
        {mode === 'DRAFT' && customer === 'WALK_IN' && (
          <Field label="Walk-in customer name" required><Input placeholder="e.g. Ram Bahadur Tamang" value={walkInName} onChange={(e) => setWalkInName(e.target.value)} /></Field>
        )}
        {mode === 'DRAFT' && (
          <Field label="Overall discount (NPR)" hint="Subtracted before 13% VAT"><Input type="number" min={0} placeholder="Optional" value={discount} onChange={(e) => setDiscount(e.target.value)} /></Field>
        )}
        <div className="space-y-2">
          <p className="text-sm font-medium text-[#1a1b1c]">Items</p>
          <ItemLineRows rows={rows} onRows={setRows} motorcycles={opts.motorcycles} inventoryItems={opts.items} allowMotorcycle={mode === 'DRAFT'} optionsLoading={opts.loading} />
        </div>
        {mode === 'POS' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Payment method">
              <Select value={method} onValueChange={(v) => setMethod(v as PaymentMethod)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PAY_METHODS.map((m) => <SelectItem key={m} value={m}>{paymentMethodLabel(m)}</SelectItem>)}
                </SelectContent>
              </Select>
              <span className="mt-1 block text-xs text-[#6f7578]">CHEQUE stays PENDING until cleared; other methods are CLEARED immediately.</span>
            </Field>
            <Field label="Amount paid (NPR)" hint={grandTotal > 0 ? `Grand total ${formatNpr(grandTotal)}` : undefined}>
              <Input type="number" min={0} value={amountPaid} onChange={(e) => { setAmountTouched(true); setAmountPaid(e.target.value); }} />
            </Field>
          </div>
        )}
        <div className="rounded-lg border border-[#b8c8cf] bg-[#3681a6]/[0.05] p-3">
          <div className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
            {mode === 'DRAFT' && <MoneyLine label="Discount" value={discountVal} />}
            <MoneyLine label="Subtotal" value={subtotal} />
            <MoneyLine label="VAT (13%)" value={vat} />
            <MoneyLine label="Grand total" value={grandTotal} strong />
            {mode === 'POS' && <MoneyLine label="Outstanding after payment" value={Math.max(0, grandTotal - num(amountPaid))} warn />}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button className={ACCENT_BTN} onClick={() => void submit()} disabled={busy || opts.loading}>{busy && <InlineSpinner className="mr-1" />} {mode === 'DRAFT' ? 'Create draft sale' : 'Checkout'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Detail-sheet sub-dialogs ──────────────────────────────────────────────────

function AddItemDialog({ saleId, onClose, onDone }: { saleId: string; onClose: () => void; onDone: () => void }) {
  const opts = useSaleOptions(true, false, true);
  const [row, setRow] = useState<LineRow>(emptyRow('MOTORCYCLE'));
  const [busy, setBusy] = useState(false);

  async function submit() {
    const line = buildLine(row, opts.motorcycles, opts.items);
    if (!line) { toast.error('Pick an item, a quantity and a price.'); return; }
    if (line.unitPrice <= 0) { toast.error('Enter a unit price above zero.'); return; }
    setBusy(true);
    try {
      await saleService.addItem(saleId, line);
      toast.success('Item added to the draft sale');
      onDone();
    } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-[680px]">
        <DialogHeader>
          <DialogTitle className="font-serif">Add item</DialogTitle>
          <DialogDescription>Appends a line to this draft sale.</DialogDescription>
        </DialogHeader>
        {opts.error && <p className="text-xs text-[#92453e]">Could not load pick-lists: {opts.error}</p>}
        <ItemLineRows rows={[row]} onRows={(rs) => { if (rs[0]) setRow(rs[0]); }} motorcycles={opts.motorcycles} inventoryItems={opts.items} allowMotorcycle optionsLoading={opts.loading} minRows={1} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button className={ACCENT_BTN} onClick={() => void submit()} disabled={busy || opts.loading}>{busy && <InlineSpinner className="mr-1" />} Add item</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RecordPaymentDialog({ saleId, outstanding, onClose, onDone }: {
  saleId: string; outstanding: number; onClose: () => void; onDone: () => void;
}) {
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [amount, setAmount] = useState(String(outstanding));
  const [reference, setReference] = useState('');
  const [bankOrPayer, setBankOrPayer] = useState('');
  const [instrumentDate, setInstrumentDate] = useState(todayIso());
  const [busy, setBusy] = useState(false);

  async function submit() {
    const amt = num(amount);
    if (amt <= 0) { toast.error('Enter a payment amount above zero.'); return; }
    if (amt > outstanding) { toast.error(`Amount exceeds the outstanding ${formatNpr(outstanding)}.`); return; }
    setBusy(true);
    try {
      const payment = await paymentService.recordForSale(saleId, { method, amount: amt, ...(reference.trim() !== '' ? { reference: reference.trim() } : {}), ...(bankOrPayer.trim() !== '' ? { bankOrPayer: bankOrPayer.trim() } : {}), ...(instrumentDate !== '' ? { instrumentDate } : {}) });
      toast.success(`Payment recorded — ${paymentStatusMeta(payment.status).label}`);
      onDone();
    } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="font-serif">Record payment</DialogTitle>
          <DialogDescription>Recorded against the outstanding balance of this sale.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Field label="Method">
            <Select value={method} onValueChange={(v) => setMethod(v as PaymentMethod)}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {PAY_METHODS.map((m) => <SelectItem key={m} value={m}>{paymentMethodLabel(m)}</SelectItem>)}
              </SelectContent>
            </Select>
            <span className="mt-1 block text-xs text-[#6f7578]">CHEQUE stays PENDING until marked cleared; every other method is CLEARED immediately.</span>
          </Field>
          <Field label="Amount (NPR)" hint={`Outstanding ${formatNpr(outstanding)}`}>
            <Input type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Reference"><Input placeholder="Cheque / txn no" value={reference} onChange={(e) => setReference(e.target.value)} /></Field>
            <Field label="Bank or payer"><Input placeholder="Bank / payer name" value={bankOrPayer} onChange={(e) => setBankOrPayer(e.target.value)} /></Field>
          </div>
          <Field label="Instrument date"><Input type="date" value={instrumentDate} onChange={(e) => setInstrumentDate(e.target.value)} /></Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button className={ACCENT_BTN} onClick={() => void submit()} disabled={busy}>{busy && <InlineSpinner className="mr-1" />} Record payment</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Shared reason-required dialog (bounce payment, cancel draft sale). */
function ReasonDialog({ title, description, confirmLabel, dismissLabel, destructive, successMsg, action, onClose, onDone }: {
  title: string; description: string; confirmLabel: string; dismissLabel: string; destructive: boolean; successMsg: string;
  action: (reason: string) => Promise<unknown>; onClose: () => void; onDone: () => void;
}) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (reason.trim() === '') { toast.error('A reason is required.'); return; }
    setBusy(true);
    try {
      await action(reason.trim());
      toast.success(successMsg);
      onDone();
    } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle className="font-serif">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <Field label="Reason" required><Textarea rows={3} placeholder="Give a short reason" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>{dismissLabel}</Button>
          <Button variant={destructive ? 'destructive' : 'default'} onClick={() => void submit()} disabled={busy}>{busy && <InlineSpinner className="mr-1" />} {confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PaymentRow({ payment, busy, onMarkCleared, onBounce }: {
  payment: PaymentResponse; busy: boolean; onMarkCleared: () => void; onBounce: () => void;
}) {
  const meta = paymentStatusMeta(payment.status);
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-[#b8c8cf] bg-white p-3">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium text-[#1a1b1c]">{paymentMethodLabel(payment.method)}</p>
          <MetaBadge label={meta.label} tone={meta.tone} />
          <span className="font-mono tabular-nums text-sm font-semibold text-[#1a1b1c]">{formatNpr(payment.amount)}</span>
        </div>
        <p className="text-xs text-[#6f7578]">Ref {payment.reference ?? '—'} · Bank/payer {payment.bankOrPayer ?? '—'} · Instrument {formatDate(payment.instrumentDate)} · Cleared {formatDateTime(payment.clearedAt)} · Recorded {formatDateTime(payment.createdAt)}</p>
      </div>
      {payment.status === 'PENDING' && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" disabled={busy}>Update <ChevronDown className="h-3.5 w-3.5" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onMarkCleared}>Mark cleared</DropdownMenuItem>
            <DropdownMenuItem onClick={onBounce}>Mark bounced…</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

// ── Sale details sheet ────────────────────────────────────────────────────────

function SaleDetailSheet({ saleId, onClose, onMutated }: { saleId: string | null; onClose: () => void; onMutated: () => void }) {
  const [sale, setSale] = useState<SaleResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [bounce, setBounce] = useState<PaymentResponse | null>(null);

  const reload = useCallback(async () => {
    if (!saleId) return;
    setLoading(true);
    setError(null);
    try {
      setSale(await saleService.get(saleId));
    } catch (e) { setError(errText(e)); } finally { setLoading(false); }
  }, [saleId]);

  useEffect(() => {
    setSale(null); setAddOpen(false); setPayOpen(false); setCancelOpen(false); setBounce(null);
    if (saleId) void reload();
  }, [reload, saleId]);

  /** Run a mutation, toast, then refresh the detail + the list behind it. */
  const mutate = useCallback(async (fn: () => Promise<unknown>, okMsg: string) => {
    try {
      await fn();
      toast.success(okMsg);
      await reload();
      onMutated();
    } catch (e) { toast.error(errText(e)); }
  }, [reload, onMutated]);

  const done = useCallback(async () => { await reload(); onMutated(); }, [reload, onMutated]);

  const current = sale && sale.id === saleId ? sale : null;
  const isDraft = current?.status === 'DRAFT';
  const canPay = current?.status === 'INVOICED' || current?.status === 'PARTIAL';
  const refundable = current ? current.status === 'INVOICED' || current.status === 'PAID' || current.status === 'PARTIAL' : false;

  return (
    <Sheet open={saleId !== null} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent className="flex flex-col gap-4 overflow-y-auto sm:max-w-[700px]">
        {!current ? (
          error ? (
            <div className="rounded-lg border border-[#92453e]/30 bg-[#92453e]/5 p-4 text-sm text-[#7a3932]">
              {error}
              <div className="mt-3"><Button variant="outline" size="sm" onClick={() => void reload()}>Retry</Button></div>
            </div>
          ) : (
            <div className="flex items-center gap-2 p-6 text-sm text-[#6f7578]"><InlineSpinner /> Loading sale…</div>
          )
        ) : (
          <>
            <SheetHeader>
              <SheetTitle className="flex flex-wrap items-center gap-2 font-serif text-xl">
                <span className="font-mono">{current.invoiceNo ?? 'DRAFT —'}</span>
                <MetaBadge label={saleStatusMeta(current.status).label} tone={saleStatusMeta(current.status).tone} />
              </SheetTitle>
              <SheetDescription>Sale details, items and payment history</SheetDescription>
            </SheetHeader>

            <div className="flex flex-wrap items-center gap-2">
              {isDraft && (
                <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" /> Add item</Button>
              )}
              {isDraft && (
                <ConfirmButton
                  destructive={false} confirmLabel="Finalize sale" title="Finalize this sale?"
                  description="An invoice number will be issued and stock will be deducted for every line. This cannot be undone."
                  onConfirm={async () => {
                    setBusy('finalize');
                    await mutate(() => saleService.finalize(current.id), 'Sale finalized — invoice issued and stock deducted');
                    setBusy(null);
                  }}
                  trigger={<Button size="sm" className={ACCENT_BTN} disabled={busy !== null}>{busy === 'finalize' && <InlineSpinner className="mr-1" />} Finalize</Button>}
                />
              )}
              {canPay && (
                <Button size="sm" className={ACCENT_BTN} disabled={busy !== null} onClick={() => setPayOpen(true)}>Record payment</Button>
              )}
              {isDraft && (
                <Button variant="outline" size="sm" className="border-[#92453e]/40 text-[#92453e] hover:bg-[#92453e]/5" disabled={busy !== null} onClick={() => setCancelOpen(true)}>Cancel sale</Button>
              )}
              {refundable && (
                <TooltipProvider delayDuration={100}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span tabIndex={0}><Button variant="outline" size="sm" disabled>Refund</Button></span>
                    </TooltipTrigger>
                    <TooltipContent>Refund workflow not available in backend yet</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            </div>

            <div className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-lg border border-[#b8c8cf] bg-white p-4 text-sm sm:grid-cols-3">
              {([['Customer', current.customerName], ['Salesperson', current.salespersonName ?? '—'], ['Created', formatDateTime(current.createdAt)], ['Invoiced', formatDateTime(current.invoicedAt)], ['Paid', formatDateTime(current.paidAt)]] as Array<[string, string]>).map(([l, v]) => (
                <div key={l}>
                  <p className="text-xs uppercase tracking-wide text-[#6f7578]">{l}</p>
                  <p className="font-medium text-[#1a1b1c]">{v}</p>
                </div>
              ))}
            </div>

            <div className="rounded-lg border border-[#b8c8cf] bg-[#3681a6]/[0.04] p-4">
              <div className="grid gap-x-8 gap-y-1.5 sm:grid-cols-2">
                {([['Subtotal', current.subtotal, false, false], ['Discount', current.discount ?? 0, false, false], ['Taxable amount', current.taxableAmount, false, false], ['VAT (13%)', current.vatAmount, false, false], ['Grand total', current.grandTotal, true, false], ['Paid', current.paidAmount, false, false], ['Outstanding', current.outstanding, false, true]] as Array<[string, number, boolean, boolean]>).map(([l, v, strong, warn]) => (
                  <MoneyLine key={l} label={l} value={v} strong={strong} warn={warn} />
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="font-serif text-base font-semibold text-[#1a1b1c]">Items ({current.items.length})</h3>
              <div className="overflow-hidden rounded-lg border border-[#b8c8cf]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Description</TableHead>
                      <TableHead className="text-right">Qty</TableHead>
                      <TableHead className="text-right">Unit price</TableHead>
                      <TableHead className="text-right">Discount</TableHead>
                      <TableHead className="text-right">Line total</TableHead>
                      {isDraft && <TableHead className="w-10"><span className="sr-only">Actions</span></TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {current.items.map((it) => (
                      <TableRow key={it.id}>
                        <TableCell>
                          <p className="text-sm text-[#1a1b1c]">{it.description}</p>
                          {it.itemSku && <p className="font-mono text-xs text-[#6f7578]">{it.itemSku}</p>}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums text-sm">{it.qty}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums text-sm">{formatNpr(it.unitPrice)}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums text-sm">{formatNpr(it.lineDiscount ?? 0)}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums text-sm">{formatNpr(it.lineTotal)}</TableCell>
                        {isDraft && (
                          <TableCell>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-[#92453e]" aria-label="Remove item" disabled={busy !== null} onClick={async () => {
                              setBusy(`item-${it.id}`);
                              await mutate(() => saleService.removeItem(current.id, it.id), 'Item removed from draft');
                              setBusy(null);
                            }}><Trash2 className="h-4 w-4" /></Button>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="font-serif text-base font-semibold text-[#1a1b1c]">Payments ({current.payments.length})</h3>
              {current.payments.length === 0 && (
                <p className="rounded-lg border border-dashed border-[#b8c8cf] p-3 text-sm text-[#6f7578]">No payments recorded yet.</p>
              )}
              <div className="space-y-2">
                {current.payments.map((p) => (
                  <PaymentRow
                    key={p.id} payment={p} busy={busy !== null} onBounce={() => setBounce(p)}
                    onMarkCleared={async () => {
                      setBusy(`pay-${p.id}`);
                      await mutate(() => paymentService.changeStatus(p.id, { status: 'CLEARED' }), 'Payment marked as cleared');
                      setBusy(null);
                    }}
                  />
                ))}
              </div>
            </div>
          </>
        )}

        {current && isDraft && addOpen && (
          <AddItemDialog saleId={current.id} onClose={() => setAddOpen(false)} onDone={() => { setAddOpen(false); void done(); }} />
        )}
        {current && canPay && payOpen && (
          <RecordPaymentDialog saleId={current.id} outstanding={current.outstanding} onClose={() => setPayOpen(false)} onDone={() => { setPayOpen(false); void done(); }} />
        )}
        {current && isDraft && cancelOpen && (
          <ReasonDialog
            title="Cancel sale" description="Cancelling discards this draft. The reason is stored with the sale."
            confirmLabel="Cancel sale" dismissLabel="Keep draft" destructive successMsg="Sale cancelled"
            action={(reason) => saleService.cancel(current.id, reason)}
            onClose={() => setCancelOpen(false)} onDone={() => { setCancelOpen(false); void done(); }}
          />
        )}
        {bounce && (
          <ReasonDialog
            title="Mark payment bounced" dismissLabel="Keep payment" destructive successMsg="Payment marked as bounced"
            description={`${paymentMethodLabel(bounce.method)} · ${formatNpr(bounce.amount)} — the sale outstanding will be recalculated.`}
            confirmLabel="Mark bounced"
            action={(reason) => paymentService.changeStatus(bounce.id, { status: 'BOUNCED', reason })}
            onClose={() => setBounce(null)} onDone={() => { setBounce(null); void done(); }}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

// ── Main module ───────────────────────────────────────────────────────────────

export function SalesModule() {
  const [page, setPage] = useState<NormalizedPage<SaleSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('ALL');
  const [paymentStatus, setPaymentStatus] = useState('ALL');
  const [type, setType] = useState('ALL');
  const [period, setPeriod] = useState('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [pageNum, setPageNum] = useState(0);
  const [reloadTick, setReloadTick] = useState(0);
  const [newOpen, setNewOpen] = useState(false);
  const [posOpen, setPosOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: SaleFilters = { page: pageNum, size: PAGE_SIZE };
      if (status !== 'ALL') params.status = status;
      if (paymentStatus !== 'ALL') params.paymentStatus = paymentStatus;
      if (type !== 'ALL') params.type = type;
      if (search !== '') params.search = search;
      if (period !== 'ALL') params.start = daysAgoIso(Number(period));
      setPage(await saleService.list(params));
    } catch (e) { setError(errText(e)); } finally { setLoading(false); }
  }, [pageNum, status, paymentStatus, type, search, period]);

  useEffect(() => {
    void load();
  }, [load, reloadTick]);

  // Debounced search + back to page 1 whenever a filter changes.
  useEffect(() => {
    const t = window.setTimeout(() => setSearch(searchInput.trim()), 350);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  useEffect(() => { setPageNum(0); }, [search, status, paymentStatus, type, period]);

  const onMutated = useCallback(() => setReloadTick((t) => t + 1), []);
  const openCreated = useCallback((sale: SaleResponse) => { setDetailId(sale.id); onMutated(); }, [onMutated]);

  const content = page?.content ?? [];
  const sumGrand = content.reduce((acc, s) => acc + s.grandTotal, 0);
  const sumOutstanding = content.reduce((acc, s) => acc + s.outstanding, 0);

  return (
    <div className="space-y-5">
      <AdminSection title="Sales" description="Invoices, POS checkout and payments">
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard label="Sales" value={content.length} sub="On this page" icon={ReceiptText} />
          <StatCard label="Grand total" value={formatNpr(sumGrand)} sub="On this page" icon={Banknote} tone="accent" />
          <StatCard label="Outstanding" value={formatNpr(sumOutstanding)} sub="On this page" icon={CircleAlert} tone={sumOutstanding > 0 ? 'warn' : 'default'} />
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <FilterSelect value={status} onChange={setStatus} width="w-[140px]" allLabel="All statuses" options={SALE_STATUSES.map((s) => [s, saleStatusMeta(s).label] as [string, string])} />
          <FilterSelect value={paymentStatus} onChange={setPaymentStatus} width="w-[140px]" allLabel="All payments" options={PAYMENT_FILTERS.map((s) => [s, paymentStatusMeta(s).label] as [string, string])} />
          <FilterSelect value={type} onChange={setType} width="w-[150px]" allLabel="All types" options={ITEM_TYPES.map((t) => [t, itemTypeLabel(t)] as [string, string])} />
          <FilterSelect value={period} onChange={setPeriod} width="w-[140px]" allLabel="All time" options={[['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days']]} />
          <Input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search invoice or customer…" className="h-9 w-[210px]" />
          <div className="ml-auto flex gap-2">
            <Button className={ACCENT_BTN} onClick={() => setNewOpen(true)}><Plus className="h-4 w-4" /> New sale</Button>
            <Button className={ACCENT_BTN} onClick={() => setPosOpen(true)}><ShoppingCart className="h-4 w-4" /> POS checkout</Button>
          </div>
        </div>
      </AdminSection>

      {error ? (
        <div className="rounded-lg border border-[#92453e]/30 bg-[#92453e]/5 p-4 text-sm text-[#7a3932]">
          {error}
          <Button variant="outline" size="sm" className="ml-3" onClick={() => void load()}>Retry</Button>
        </div>
      ) : loading && !page ? (
        <TableSkeleton rows={6} />
      ) : content.length === 0 ? (
        <AdminEmpty icon={PackageOpen} title="No sales found" hint="Adjust the filters above, or create a draft sale / POS checkout to get started." />
      ) : (
        <div className="overflow-hidden rounded-lg border border-[#b8c8cf] bg-white">
          <Table>
            <TableHeader>
              <TableRow className="bg-black/[0.03] hover:bg-black/[0.03]">
                <TableHead>Invoice no</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Salesperson</TableHead>
                <TableHead className="text-right">Grand total</TableHead>
                <TableHead className="text-right">Paid</TableHead>
                <TableHead className="text-right">Outstanding</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Invoiced</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {content.map((s) => (
                <TableRow key={s.id} className={cn(loading && 'opacity-60')}>
                    <TableCell>
                      {s.invoiceNo ? <span className="font-mono text-sm text-[#1a1b1c]">{s.invoiceNo}</span> : <span className="text-xs text-[#6f7578]">DRAFT —</span>}
                    </TableCell>
                    <TableCell className="text-sm text-[#1a1b1c]">{s.customerName}</TableCell>
                    <TableCell className="text-sm text-[#6f7578]">{s.salespersonName ?? '—'}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-sm text-[#1a1b1c]">{formatNpr(s.grandTotal)}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-sm text-[#1a1b1c]">{formatNpr(s.paidAmount)}</TableCell>
                    <TableCell className={cn('text-right font-mono tabular-nums text-sm', s.outstanding > 0 ? 'text-[#a18347]' : 'text-[#1a1b1c]')}>{formatNpr(s.outstanding)}</TableCell>
                    <TableCell><MetaBadge label={saleStatusMeta(s.status).label} tone={saleStatusMeta(s.status).tone} /></TableCell>
                    <TableCell className="text-sm text-[#6f7578]">{formatDate(s.invoicedAt)}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" onClick={() => setDetailId(s.id)}>Open details</Button>
                    </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {page && page.totalElements > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-xs text-[#6f7578]">
            Page {page.page + 1} of {Math.max(page.totalPages, 1)} · {page.totalElements} {page.totalElements === 1 ? 'sale' : 'sales'}
            {loading && <InlineSpinner className="text-[#6f7578]" />}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page.page <= 0 || loading} onClick={() => setPageNum((p) => Math.max(0, p - 1))}>Previous</Button>
            <Button variant="outline" size="sm" disabled={page.last || loading} onClick={() => setPageNum((p) => p + 1)}>Next</Button>
          </div>
        </div>
      )}

      {newOpen && <SaleFormDialog mode="DRAFT" onClose={() => setNewOpen(false)} onCreated={(sale) => { setNewOpen(false); openCreated(sale); }} />}
      {posOpen && <SaleFormDialog mode="POS" onClose={() => setPosOpen(false)} onCreated={(sale) => { setPosOpen(false); openCreated(sale); }} />}
      <SaleDetailSheet saleId={detailId} onClose={() => setDetailId(null)} onMutated={onMutated} />
    </div>
  );
}
