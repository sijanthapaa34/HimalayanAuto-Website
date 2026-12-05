'use client';

// Customer directory: debounced search, create/edit dialog (phone is the
// customer key and is immutable after creation), consent chips, and a detail
// sheet with edit + admin-only delete. All data comes from the Spring backend
// via customerService — no local business data.

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { MoreHorizontal, Plus, Search, Trash2, Users } from 'lucide-react';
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
import { Textarea } from '@/components/ui/textarea';
import { ApiError } from '@/lib/backend/client';
import { customerTypeLabel } from '@/lib/backend/labels';
import { customerService } from '@/lib/backend/services';
import type {
  CreateCustomerRequest,
  CustomerResponse,
  CustomerType,
  UpdateCustomerRequest,
} from '@/lib/backend/types';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 10;

// ─── Small helpers ────────────────────────────────────────────────────────

function useDebounced(value: string, delay = 350): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(t);
  }, [value, delay]);
  return debounced;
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

function ConsentChip({ kind }: { kind: 'sms' | 'email' }) {
  const isSms = kind === 'sms';
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
        isSms ? 'border-[#3681a6]/30 bg-[#3681a6]/10 text-[#2b6a8a]' : 'border-[#466a8e]/30 bg-[#466a8e]/10 text-[#3a5878]',
      )}
    >
      {isSms ? 'SMS OK' : 'Email OK'}
    </span>
  );
}

// ─── Create / edit dialog ─────────────────────────────────────────────────

interface CustomerFormState {
  name: string;
  phone: string;
  email: string;
  type: CustomerType;
  address: string;
  wardNo: string;
  city: string;
  district: string;
  province: string;
  panOrVat: string;
  consentSms: boolean;
  consentEmail: boolean;
  notes: string;
  acquisitionSource: string;
}

const emptyForm = (): CustomerFormState => ({
  name: '',
  phone: '',
  email: '',
  type: 'INDIVIDUAL',
  address: '',
  wardNo: '',
  city: '',
  district: '',
  province: '',
  panOrVat: '',
  consentSms: false,
  consentEmail: false,
  notes: '',
  acquisitionSource: '',
});

function formFromCustomer(c: CustomerResponse): CustomerFormState {
  return {
    name: c.name,
    phone: c.phone,
    email: c.email ?? '',
    type: c.type,
    address: c.address ?? '',
    wardNo: c.wardNo ?? '',
    city: c.city ?? '',
    district: c.district ?? '',
    province: c.province ?? '',
    panOrVat: c.panOrVat ?? '',
    consentSms: c.consentSms,
    consentEmail: c.consentEmail,
    notes: c.notes ?? '',
    acquisitionSource: c.acquisitionSource ?? '',
  };
}

export type CustomerDialogState = { mode: 'create' } | { mode: 'edit'; customer: CustomerResponse };

function CustomerDialog({
  state,
  onClose,
  onSaved,
}: {
  state: CustomerDialogState | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<CustomerFormState>(emptyForm());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = state !== null;
  const isEdit = state?.mode === 'edit';

  useEffect(() => {
    if (!state) return;
    setForm(state.mode === 'create' ? emptyForm() : formFromCustomer(state.customer));
    setError(null);
    setBusy(false);
  }, [state]);

  function patch(p: Partial<CustomerFormState>) {
    setForm((f) => ({ ...f, ...p }));
  }

  async function submit() {
    if (!state) return;
    setError(null);
    if (!form.name.trim()) { setError('Name is required.'); return; }
    if (!isEdit && !form.phone.trim()) { setError('Phone is required — it is the customer key.'); return; }

    setBusy(true);
    try {
      if (state.mode === 'create') {
        const body: CreateCustomerRequest = {
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim() || undefined,
          address: form.address.trim() || undefined,
          wardNo: form.wardNo.trim() || undefined,
          city: form.city.trim() || undefined,
          district: form.district.trim() || undefined,
          province: form.province.trim() || undefined,
          type: form.type,
          panOrVat: form.panOrVat.trim() || undefined,
          consentSms: form.consentSms,
          consentEmail: form.consentEmail,
          notes: form.notes.trim() || undefined,
          acquisitionSource: form.acquisitionSource.trim() || undefined,
        };
        await customerService.create(body);
        toast.success('Customer created');
      } else {
        // Phone is omitted on update — it is the customer key and cannot change.
        const body: UpdateCustomerRequest = {
          name: form.name.trim(),
          email: form.email.trim() || undefined,
          address: form.address.trim() || undefined,
          wardNo: form.wardNo.trim() || undefined,
          city: form.city.trim() || undefined,
          district: form.district.trim() || undefined,
          province: form.province.trim() || undefined,
          type: form.type,
          panOrVat: form.panOrVat.trim() || undefined,
          consentSms: form.consentSms,
          consentEmail: form.consentEmail,
          notes: form.notes.trim() || undefined,
          acquisitionSource: form.acquisitionSource.trim() || undefined,
        };
        await customerService.update(state.customer.id, body);
        toast.success('Customer updated');
      }
      onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? `${e.code}: ${e.message}` : 'Could not save the customer — try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle className="font-serif text-lg">{isEdit ? 'Edit customer' : 'Add customer'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Update the customer record — the phone number stays fixed.'
              : 'The phone number identifies the customer across sales, service and CRM.'}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Name" required>
            <Input value={form.name} onChange={(e) => patch({ name: e.target.value })} placeholder="Full name" />
          </Field>
          <Field
            label="Phone"
            required={!isEdit}
            hint={isEdit ? 'Phone is the customer key — it cannot be changed.' : 'e.g. 98XXXXXXXX'}
          >
            <Input
              value={form.phone}
              onChange={(e) => patch({ phone: e.target.value })}
              disabled={isEdit}
              className={cn('font-mono', isEdit && 'opacity-70')}
            />
          </Field>
          <Field label="Email" hint="Optional.">
            <Input type="email" value={form.email} onChange={(e) => patch({ email: e.target.value })} />
          </Field>
          <Field label="Type">
            <Select value={form.type} onValueChange={(v) => patch({ type: v as CustomerType })}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {(['INDIVIDUAL', 'CORPORATE', 'FOREIGN_TOURIST'] as CustomerType[]).map((t) => (
                  <SelectItem key={t} value={t}>{customerTypeLabel(t)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Address" className="sm:col-span-2">
            <Input value={form.address} onChange={(e) => patch({ address: e.target.value })} placeholder="Street / locality" />
          </Field>
          <Field label="Ward no." hint="Optional.">
            <Input value={form.wardNo} onChange={(e) => patch({ wardNo: e.target.value })} className="font-mono" placeholder="10" />
          </Field>
          <Field label="City">
            <Input value={form.city} onChange={(e) => patch({ city: e.target.value })} />
          </Field>
          <Field label="District">
            <Input value={form.district} onChange={(e) => patch({ district: e.target.value })} />
          </Field>
          <Field label="Province">
            <Input value={form.province} onChange={(e) => patch({ province: e.target.value })} />
          </Field>
          <Field label="PAN / VAT no." hint="For corporate billing — optional.">
            <Input value={form.panOrVat} onChange={(e) => patch({ panOrVat: e.target.value })} className="font-mono" />
          </Field>
          <Field label="Acquisition source" hint="How did we meet them?">
            <Input value={form.acquisitionSource} onChange={(e) => patch({ acquisitionSource: e.target.value })} placeholder="Walk-in, referral, campaign…" />
          </Field>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 sm:col-span-2">
            <div className="flex items-center gap-2">
              <Switch
                checked={form.consentSms}
                onCheckedChange={(v) => patch({ consentSms: v })}
                aria-label="Consent to receive SMS"
              />
              <span className="text-sm text-[#1a1b1c]">Consent to SMS</span>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={form.consentEmail}
                onCheckedChange={(v) => patch({ consentEmail: v })}
                aria-label="Consent to receive email"
              />
              <span className="text-sm text-[#1a1b1c]">Consent to email</span>
            </div>
          </div>
          <Field label="Notes" className="sm:col-span-2">
            <Textarea rows={3} value={form.notes} onChange={(e) => patch({ notes: e.target.value })} placeholder="Preferences, follow-ups…" />
          </Field>
        </div>

        <FormError message={error} />

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy} className="border-[#b8c8cf] text-[#334650]">Cancel</Button>
          <Button onClick={() => void submit()} disabled={busy} className="bg-[#3681a6] text-white hover:bg-[#2b6a8a]">
            {busy && <InlineSpinner className="mr-1" />} {isEdit ? 'Save changes' : 'Create customer'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Details sheet ────────────────────────────────────────────────────────

function CustomerDetailsSheet({
  customerId,
  isAdmin,
  refreshKey,
  onClose,
  onEdit,
  onDeleted,
}: {
  customerId: string | null;
  isAdmin: boolean;
  refreshKey: number;
  onClose: () => void;
  onEdit: (customer: CustomerResponse) => void;
  onDeleted: () => void;
}) {
  // The body is keyed by customer id and only rendered while the sheet is
  // open, so every open starts with fresh, loading state.
  return (
    <Sheet open={customerId !== null} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-[560px]">
        {customerId !== null && (
          <CustomerDetailsBody
            key={customerId}
            customerId={customerId}
            isAdmin={isAdmin}
            refreshKey={refreshKey}
            onEdit={onEdit}
            onDeleted={onDeleted}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function CustomerDetailsBody({
  customerId,
  isAdmin,
  refreshKey,
  onEdit,
  onDeleted,
}: {
  customerId: string;
  isAdmin: boolean;
  refreshKey: number;
  onEdit: (customer: CustomerResponse) => void;
  onDeleted: () => void;
}) {
  const [customer, setCustomer] = useState<CustomerResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    customerService
      .get(customerId)
      .then((res) => { if (alive) { setCustomer(res); setError(null); } })
      .catch((e: unknown) => { if (alive) setError(e instanceof ApiError ? e.message : 'Could not load this customer.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [customerId, refreshKey]);

  return (
    <>
        <SheetHeader className="border-b border-[#b8c8cf] pb-3">
          <SheetTitle className="flex flex-wrap items-center gap-2 font-serif text-xl">
            {customer?.name ?? 'Customer details'}
            {customer && <MetaBadge label={customerTypeLabel(customer.type)} tone="neutral" />}
          </SheetTitle>
          <SheetDescription>
            {customer ? <span className="font-mono">{customer.phone}</span> : 'Loading customer…'}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-5 px-4 py-5">
          {loading && (
            <div className="flex items-center gap-2 text-sm text-[#6f7578]" aria-busy="true">
              <InlineSpinner /> Loading customer…
            </div>
          )}
          {!loading && error && (
            <p role="alert" className="rounded-md border border-[#92453e]/30 bg-[#92453e]/10 px-3 py-2 text-sm text-[#7a3932]">{error}</p>
          )}
          {!loading && !error && customer && (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <DetailField label="Phone" mono>{customer.phone}</DetailField>
                <DetailField label="Email">{customer.email ?? '—'}</DetailField>
                <DetailField label="Type">{customerTypeLabel(customer.type)}</DetailField>
                <DetailField label="Address" wide>{customer.address ?? '—'}</DetailField>
                <DetailField label="Ward no." mono>{customer.wardNo ?? '—'}</DetailField>
                <DetailField label="City">{customer.city ?? '—'}</DetailField>
                <DetailField label="District">{customer.district ?? '—'}</DetailField>
                <DetailField label="Province">{customer.province ?? '—'}</DetailField>
                <DetailField label="PAN / VAT" mono>{customer.panOrVat ?? '—'}</DetailField>
                <DetailField label="Acquisition source">{customer.acquisitionSource ?? '—'}</DetailField>
                <DetailField label="Created">{formatDate(customer.createdAt)}</DetailField>
                <DetailField label="Consent" wide>
                  {customer.consentSms || customer.consentEmail ? (
                    <span className="flex flex-wrap gap-1.5">
                      {customer.consentSms && <ConsentChip kind="sms" />}
                      {customer.consentEmail && <ConsentChip kind="email" />}
                    </span>
                  ) : (
                    'No marketing consent'
                  )}
                </DetailField>
                <DetailField label="Notes" wide>{customer.notes ?? '—'}</DetailField>
                <DetailField label="Customer ID" mono wide>{customer.id}</DetailField>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onEdit(customer)}
                  className="border-[#b8c8cf] text-[#334650]"
                >
                  Edit
                </Button>
                {isAdmin && (
                  <ConfirmButton
                    title="Delete customer"
                    description={`This permanently removes ${customer.name} (${customer.phone}) from the directory. This cannot be undone.`}
                    confirmLabel="Delete customer"
                    onConfirm={async () => {
                      try {
                        await customerService.remove(customer.id);
                        toast.success('Customer deleted');
                        onDeleted();
                      } catch (e) {
                        toast.error(e instanceof ApiError ? e.message : 'Could not delete the customer.');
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
            </>
          )}
        </div>
    </>
  );
}

// ─── Main module ──────────────────────────────────────────────────────────

export function CustomersModule() {
  const { user } = useApp();
  const isAdmin = (user?.roles ?? []).includes('ADMIN');

  const [searchInput, setSearchInput] = useState('');
  const search = useDebounced(searchInput);
  const [page, setPage] = useState(0);

  const [data, setData] = useState<Awaited<ReturnType<typeof customerService.list>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dialog, setDialog] = useState<CustomerDialogState | null>(null);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [detailsRefresh, setDetailsRefresh] = useState(0);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await customerService.list({
        search: search || undefined,
        page,
        size: PAGE_SIZE,
      });
      setData(res);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load customers.');
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => { void loadList(); }, [loadList]);
  useEffect(() => { setPage(0); }, [search]);

  const customers = data?.content ?? [];
  const total = data?.totalElements ?? 0;
  const rangeFrom = data && total > 0 ? data.page * data.size + 1 : 0;
  const rangeTo = data ? Math.min((data.page + 1) * data.size, total) : 0;

  const handleSaved = useCallback(() => {
    void loadList();
    setDetailsRefresh((v) => v + 1);
  }, [loadList]);

  return (
    <div className="space-y-5">
      <AdminSection
        title="Customers"
        description="Everyone who buys, services or enquires — one directory."
        actions={
          <Button size="sm" onClick={() => setDialog({ mode: 'create' })} className="bg-[#3681a6] text-white hover:bg-[#2b6a8a]">
            <Plus className="h-4 w-4" aria-hidden /> Add customer
          </Button>
        }
      >
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#b8c8cf] bg-white p-3 shadow-sm">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6f7578]" aria-hidden />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name or phone…"
              className="pl-8"
              aria-label="Search customers"
            />
          </div>
        </div>
      </AdminSection>

      {/* List */}
      <div className="overflow-hidden rounded-lg border border-[#b8c8cf] bg-white shadow-sm">
        {loading ? (
          <div className="p-4"><TableSkeleton rows={6} /></div>
        ) : error ? (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <p role="alert" className="text-sm text-[#7a3932]">{error}</p>
            <Button size="sm" variant="outline" onClick={() => void loadList()} className="border-[#b8c8cf] text-[#334650]">Retry</Button>
          </div>
        ) : customers.length === 0 ? (
          <AdminEmpty
            icon={Users}
            title="No customers found"
            hint={search ? 'No one matches that search — try a name or phone number.' : 'Add the first customer to get started.'}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-[#b8c8cf] hover:bg-transparent">
                    <TableHead className="h-10 text-xs uppercase tracking-wide text-[#6f7578]">Customer</TableHead>
                    <TableHead className="h-10 text-xs uppercase tracking-wide text-[#6f7578]">Type</TableHead>
                    <TableHead className="h-10 text-xs uppercase tracking-wide text-[#6f7578]">City / District</TableHead>
                    <TableHead className="h-10 text-xs uppercase tracking-wide text-[#6f7578]">PAN / VAT</TableHead>
                    <TableHead className="h-10 text-xs uppercase tracking-wide text-[#6f7578]">Consent</TableHead>
                    <TableHead className="h-10 text-xs uppercase tracking-wide text-[#6f7578]">Created</TableHead>
                    <TableHead className="h-10 w-12 text-xs uppercase tracking-wide text-[#6f7578]"><span className="sr-only">Actions</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customers.map((c) => (
                    <TableRow key={c.id} className="border-[#b8c8cf] hover:bg-[#eff0f1]/60">
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => setDetailsId(c.id)}
                          className="text-left text-sm font-medium text-[#1a1b1c] hover:text-[#2b6a8a] hover:underline"
                        >
                          {c.name}
                        </button>
                        <span className="mt-0.5 block font-mono text-xs text-[#6f7578]">{c.phone}</span>
                      </TableCell>
                      <TableCell><MetaBadge label={customerTypeLabel(c.type)} tone="neutral" /></TableCell>
                      <TableCell className="text-sm text-[#334650]">
                        {[c.city, c.district].filter(Boolean).join(', ') || '—'}
                      </TableCell>
                      <TableCell className="font-mono text-sm text-[#334650]">{c.panOrVat ?? '—'}</TableCell>
                      <TableCell>
                        {c.consentSms || c.consentEmail ? (
                          <span className="flex flex-wrap gap-1.5">
                            {c.consentSms && <ConsentChip kind="sms" />}
                            {c.consentEmail && <ConsentChip kind="email" />}
                          </span>
                        ) : (
                          <span className="text-sm text-[#6f7578]">—</span>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm text-[#6f7578]">{formatDate(c.createdAt)}</TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-[#334650]" aria-label={`Actions for ${c.name}`}>
                              <MoreHorizontal className="h-4 w-4" aria-hidden />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            <DropdownMenuItem onSelect={() => setDetailsId(c.id)}>
                              <Users className="h-4 w-4" aria-hidden /> Open details
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="flex items-center justify-between border-t border-[#b8c8cf] px-4 py-3">
              <p className="font-mono text-xs text-[#6f7578]">
                {total === 0 ? '0 customers' : `${rangeFrom}–${rangeTo} of ${total} customers`}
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

      <CustomerDialog
        state={dialog}
        onClose={() => setDialog(null)}
        onSaved={handleSaved}
      />

      <CustomerDetailsSheet
        customerId={detailsId}
        isAdmin={isAdmin}
        refreshKey={detailsRefresh}
        onClose={() => setDetailsId(null)}
        onEdit={(customer) => setDialog({ mode: 'edit', customer })}
        onDeleted={() => {
          setDetailsId(null);
          void loadList();
        }}
      />
    </div>
  );
}
