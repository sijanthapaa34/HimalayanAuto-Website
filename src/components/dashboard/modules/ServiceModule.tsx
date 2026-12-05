'use client';

// Workshop (service) module — job cards + technicians for ADMIN / SERVICE.
// All reads and writes go through `src/lib/backend/services.ts`; the backend's
// status machine (JOB_TRANSITIONS) is mirrored for the advance-status menu.

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  Bike,
  Check,
  ClipboardList,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserRound,
  Wrench,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { ApiError, type NormalizedPage } from '@/lib/backend/client';
import { JOB_TRANSITIONS, humanize, jobStatusMeta, serviceTypeLabel } from '@/lib/backend/labels';
import {
  customerService,
  inventoryService,
  jobCardService,
  motorcycleService,
  technicianService,
} from '@/lib/backend/services';
import type {
  AddJobCardLabourRequest,
  AdvanceJobCardStatusRequest,
  BikeDetailsRequest,
  CreateJobCardRequest,
  CustomerResponse,
  InventoryItemListResponse,
  JobCardResponse,
  JobCardStatus,
  JobCardSummaryResponse,
  MotorcycleListResponse,
  ServiceType,
  TechnicianResponse,
  UpdateJobCardRequest,
} from '@/lib/backend/types';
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
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { formatDate, formatDateTime, formatNpr, isValidNepalPhone } from '@/lib/format';
import { cn } from '@/lib/utils';

// ─── Constants ────────────────────────────────────────────────────────────

const PAGE_SIZE = 10;
const ALL = '__ALL__';
const NONE = '__NONE__';
const BTN_ACCENT = 'bg-[#3681a6] text-white hover:bg-[#2b6a8a]';

const JOB_STATUSES: JobCardStatus[] = [
  'CREATED',
  'DIAGNOSING',
  'AWAITING_APPROVAL',
  'APPROVED',
  'IN_PROGRESS',
  'QUALITY_CHECK',
  'READY_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED_BY_CUSTOMER',
  'CANCELLED_BY_SHOWROOM',
];

const SERVICE_TYPES: ServiceType[] = [
  'REGULAR_SERVICE',
  'REPAIR',
  'WARRANTY_SERVICE',
  'ACCIDENT_REPAIR',
  'PRE_DELIVERY_INSPECTION',
  'PARTS_FITTING',
  'ELECTRICAL_WORK',
  'OTHER',
];

const RATE_TYPES = ['HOURLY', 'FLAT'] as const;

const BIKE_SOURCE_OPTIONS = [
  { value: 'tracked' as const, title: 'Tracked unit', desc: 'Pick a motorcycle from showroom stock' },
  { value: 'walkin' as const, title: 'Walk-in bike', desc: 'Type the brand, model and reg / engine no' },
];

/** Statuses that lock the card — no further edits allowed. */
const LOCKED_STATUSES: JobCardStatus[] = ['DELIVERED', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_SHOWROOM'];
/** Parts can no longer be added once the bike is waiting for pickup (or gone). */
const PART_LOCKED_STATUSES: JobCardStatus[] = [
  'READY_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED_BY_CUSTOMER',
  'CANCELLED_BY_SHOWROOM',
];

// ─── Small helpers & shared fragments ─────────────────────────────────────

function errMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) return err.message || fallback;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

function numOrNull(raw: string): number | undefined {
  const t = raw.trim();
  if (!t) return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

function useDebounced(value: string, delay = 350): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <p className="rounded-md border border-[#92453e]/30 bg-[#92453e]/5 px-3 py-2 text-sm text-[#92453e]">
      {message}
    </p>
  );
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-[#92453e]/40 bg-[#92453e]/5 px-6 py-10 text-center">
      <p className="text-sm font-medium text-[#92453e]">{message}</p>
      <Button variant="outline" size="sm" className="text-[#2b6a8a]" onClick={onRetry}>
        <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Retry
      </Button>
    </div>
  );
}

function Pager({
  page,
  totalPages,
  totalElements,
  loading,
  onPage,
}: {
  page: number;
  totalPages: number;
  totalElements: number;
  loading: boolean;
  onPage: (p: number) => void;
}) {
  if (totalElements === 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="font-mono text-xs text-[#6f7578]">
        {totalElements.toLocaleString('en-IN')} record{totalElements === 1 ? '' : 's'} · page {page} of{' '}
        {Math.max(totalPages, 1)}
      </p>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" disabled={loading || page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={loading || page >= totalPages}
          onClick={() => onPage(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-3">
      <span className="w-36 shrink-0 pt-0.5 text-[11px] font-medium uppercase tracking-wide text-[#6f7578]">
        {label}
      </span>
      <div className="min-w-0 flex-1 text-sm text-[#1a1b1c]">{children}</div>
    </div>
  );
}

function MoneyTile({ label, value, emphasis = false }: { label: string; value: string; emphasis?: boolean }) {
  return (
    <div
      className={cn(
        'rounded-md border px-3 py-2',
        emphasis ? 'border-[#3681a6]/40 bg-[#3681a6]/5' : 'border-[#b8c8cf] bg-white',
      )}
    >
      <p className="text-[11px] font-medium uppercase tracking-wide text-[#6f7578]">{label}</p>
      <p className={cn('mt-0.5 font-mono text-base', emphasis ? 'font-semibold text-[#2b6a8a]' : 'text-[#1a1b1c]')}>
        {value}
      </p>
    </div>
  );
}

// ─── Root ─────────────────────────────────────────────────────────────────

export function ServiceModule() {
  return (
    <Tabs defaultValue="jobs" className="space-y-4">
      <TabsList className="bg-white shadow-sm">
        <TabsTrigger value="jobs" className="gap-1.5">
          <ClipboardList className="h-4 w-4" aria-hidden /> Job cards
        </TabsTrigger>
        <TabsTrigger value="technicians" className="gap-1.5">
          <UserRound className="h-4 w-4" aria-hidden /> Technicians
        </TabsTrigger>
      </TabsList>
      <TabsContent value="jobs" className="mt-0">
        <JobsTab />
      </TabsContent>
      <TabsContent value="technicians" className="mt-0">
        <TechniciansTab />
      </TabsContent>
    </Tabs>
  );
}

// ─── TAB A — Job cards ────────────────────────────────────────────────────

function JobsTab() {
  const [status, setStatus] = useState('');
  const [serviceTypeFilter, setServiceTypeFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const search = useDebounced(searchInput);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);

  const [data, setData] = useState<NormalizedPage<JobCardSummaryResponse> | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await jobCardService.list({
        status: status || undefined,
        search: search || undefined,
        from: from || undefined,
        to: to || undefined,
        page: page - 1,
        size: PAGE_SIZE,
      });
      setData(res);
    } catch (err) {
      setLoadError(errMessage(err, 'Could not load job cards.'));
    } finally {
      setLoading(false);
    }
  }, [status, search, from, to, page, version]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [search]);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  const rows = data?.content ?? [];
  const totalPages = data?.totalPages ?? 1;
  const totalElements = data?.totalElements ?? 0;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-end gap-2 rounded-lg border border-[#b8c8cf] bg-white p-3 shadow-sm">
        <Field label="Status" className="w-[180px]">
          <Select
            value={status || ALL}
            onValueChange={(v) => {
              setStatus(v === ALL ? '' : v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All statuses</SelectItem>
              {JOB_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {jobStatusMeta(s).label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field label="Service type" className="w-[200px]">
          <Select
            value={serviceTypeFilter || ALL}
            onValueChange={(v) => {
              setServiceTypeFilter(v === ALL ? '' : v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="All service types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All service types</SelectItem>
              {SERVICE_TYPES.map((s) => (
                <SelectItem key={s} value={s}>
                  {serviceTypeLabel(s)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field label="Search" className="min-w-[240px] flex-1">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6f7578]"
              aria-hidden
            />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Job card no, customer, phone, reg no, engine no…"
              className="pl-8"
            />
          </div>
        </Field>

        <Field label="From" className="w-[145px]">
          <Input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />
        </Field>
        <Field label="To" className="w-[145px]">
          <Input
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />
        </Field>

        <Button className={BTN_ACCENT} onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden /> New job card
        </Button>
      </div>

      {/* List */}
      <AdminSection title="Job cards" description="Workshop orders from intake to delivery.">
        {loadError ? (
          <LoadError message={loadError} onRetry={() => void load()} />
        ) : loading && !data ? (
          <TableSkeleton rows={6} />
        ) : rows.length === 0 ? (
          <AdminEmpty
            icon={ClipboardList}
            title="No job cards found"
            hint="Adjust the filters above — or open a new job card to start a job."
          />
        ) : (
          <>
            <div
              className={cn(
                'overflow-hidden rounded-lg border border-[#b8c8cf] bg-white shadow-sm',
                loading && 'opacity-60',
              )}
            >
              <Table>
                <TableHeader>
                  <TableRow className="bg-[#eff0f1]/60 hover:bg-[#eff0f1]/60">
                    <TableHead>Job card</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Bike</TableHead>
                    <TableHead>Service</TableHead>
                    <TableHead>Technician</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="font-mono text-xs font-medium text-[#2b6a8a]">{row.jobCardNo}</TableCell>
                      <TableCell>
                        <span className="block text-sm font-medium text-[#1a1b1c]">{row.customerName}</span>
                        <span className="block font-mono text-xs text-[#6f7578]">{row.customerPhone}</span>
                      </TableCell>
                      <TableCell>
                        {row.bikeBrand ? (
                          <>
                            <span className="block text-sm text-[#1a1b1c]">
                              {row.bikeBrand} {row.bikeModel}
                            </span>
                            <span className="block font-mono text-xs text-[#6f7578]">
                              {row.bikeRegNo ?? 'No reg no'}
                            </span>
                          </>
                        ) : (
                          <span className="text-sm text-[#6f7578]">Walk-in</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-[#1a1b1c]">{serviceTypeLabel(row.serviceType)}</TableCell>
                      <TableCell className="text-sm text-[#1a1b1c]">
                        {row.technicianName ?? <span className="text-[#6f7578]">Unassigned</span>}
                      </TableCell>
                      <TableCell>
                        <MetaBadge {...jobStatusMeta(row.status)} />
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm text-[#1a1b1c]">
                        {formatNpr(row.total)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm text-[#6f7578]">
                        {formatDate(row.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" onClick={() => setActiveJobId(row.id)}>
                          Open details
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <Pager
              page={page}
              totalPages={totalPages}
              totalElements={totalElements}
              loading={loading}
              onPage={setPage}
            />
          </>
        )}
      </AdminSection>

      <CreateJobCardDialog open={createOpen} onOpenChange={setCreateOpen} onCreated={refresh} />
      <JobCardDetailsSheet jobCardId={activeJobId} onClose={() => setActiveJobId(null)} onChanged={refresh} />
    </div>
  );
}

// ─── Create job card dialog ───────────────────────────────────────────────

function CreateJobCardDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onCreated: () => void;
}) {
  const [customers, setCustomers] = useState<CustomerResponse[]>([]);
  const [motorcycles, setMotorcycles] = useState<MotorcycleListResponse[]>([]);
  const [technicians, setTechnicians] = useState<TechnicianResponse[]>([]);
  const [optsLoading, setOptsLoading] = useState(false);

  const [customerId, setCustomerId] = useState('');
  const [bikeSource, setBikeSource] = useState<'tracked' | 'walkin'>('tracked');
  const [motorcycleId, setMotorcycleId] = useState('');
  const [bikeBrand, setBikeBrand] = useState('');
  const [bikeModel, setBikeModel] = useState('');
  const [bikeRegNo, setBikeRegNo] = useState('');
  const [bikeEngineNo, setBikeEngineNo] = useState('');
  const [bikeColor, setBikeColor] = useState('');
  const [technicianId, setTechnicianId] = useState(NONE);
  const [odometerKm, setOdometerKm] = useState('');
  const [serviceType, setServiceType] = useState<ServiceType | ''>('');
  const [complaints, setComplaints] = useState<string[]>(['']);
  const [laborDescription, setLaborDescription] = useState('');
  const [laborCharge, setLaborCharge] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    async function loadOptions() {
      setOptsLoading(true);
      try {
        const [c, m, t] = await Promise.all([
          customerService.list({ size: 50 }),
          motorcycleService.list({ size: 50 }),
          technicianService.list({ size: 50 }),
        ]);
        if (cancelled) return;
        setCustomers(c.content);
        setMotorcycles(m.content);
        setTechnicians(t.content);
      } catch (err) {
        if (!cancelled) toast.error(errMessage(err, 'Could not load customers, units or technicians.'));
      } finally {
        if (!cancelled) setOptsLoading(false);
      }
    }
    void loadOptions();
    return () => {
      cancelled = true;
    };
  }, [open]);

  function resetForm() {
    setCustomerId('');
    setBikeSource('tracked');
    setMotorcycleId('');
    setBikeBrand('');
    setBikeModel('');
    setBikeRegNo('');
    setBikeEngineNo('');
    setBikeColor('');
    setTechnicianId(NONE);
    setOdometerKm('');
    setServiceType('');
    setComplaints(['']);
    setLaborDescription('');
    setLaborCharge('');
    setInternalNotes('');
    setFormError(null);
  }

  function submit() {
    setFormError(null);
    const problems: string[] = [];
    if (!customerId) problems.push('Choose the customer this job card is for.');
    if (!serviceType) problems.push('Choose the service type.');
    if (bikeSource === 'tracked' && !motorcycleId) {
      problems.push('Choose the tracked unit — or switch to a walk-in bike.');
    }
    if (bikeSource === 'walkin') {
      if (!bikeBrand.trim()) problems.push('Bike brand is required for a walk-in bike.');
      if (!bikeModel.trim()) problems.push('Bike model is required for a walk-in bike.');
      if (!bikeRegNo.trim() && !bikeEngineNo.trim()) {
        problems.push('A walk-in bike needs a reg no or an engine no — at least one.');
      }
    }
    const odo = numOrNull(odometerKm);
    if (odometerKm.trim() && (odo === undefined || odo < 0)) problems.push('Odometer must be a non-negative number.');
    const charge = numOrNull(laborCharge);
    if (laborCharge.trim() && (charge === undefined || charge < 0)) {
      problems.push('Labour charge must be a non-negative number.');
    }
    if (problems.length > 0) {
      setFormError(problems.join(' '));
      return;
    }

    const payload: CreateJobCardRequest = { customerId, serviceType: serviceType as ServiceType };
    if (bikeSource === 'tracked') {
      payload.motorcycleId = motorcycleId;
    } else {
      const details: BikeDetailsRequest = { brand: bikeBrand.trim(), model: bikeModel.trim() };
      if (bikeRegNo.trim()) details.regNo = bikeRegNo.trim();
      if (bikeEngineNo.trim()) details.engineNo = bikeEngineNo.trim();
      if (bikeColor.trim()) details.color = bikeColor.trim();
      payload.bikeDetails = details;
    }
    if (technicianId !== NONE) payload.technicianId = technicianId;
    if (odo !== undefined) payload.odometerKm = odo;
    const complaintList = complaints.map((c) => c.trim()).filter((c) => c.length > 0);
    if (complaintList.length > 0) payload.complaints = complaintList;
    if (laborDescription.trim()) payload.laborDescription = laborDescription.trim();
    if (charge !== undefined) payload.laborCharge = charge;
    if (internalNotes.trim()) payload.internalNotes = internalNotes.trim();

    setSaving(true);
    jobCardService
      .create(payload)
      .then((created) => {
        toast.success(`Job card ${created.jobCardNo} opened.`);
        resetForm();
        onOpenChange(false);
        onCreated();
      })
      .catch((err: unknown) => {
        const msg = errMessage(err, 'Could not open the job card.');
        setFormError(msg);
        toast.error(msg);
      })
      .finally(() => setSaving(false));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-[700px]">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl text-[#1a1b1c]">Open job card</DialogTitle>
          <DialogDescription>
            Register the bike, pick a technician and capture the rider&apos;s complaints for the workshop.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {formError && <ErrorBanner message={formError} />}

          <Field label="Customer" required>
            <Select value={customerId} onValueChange={setCustomerId} disabled={optsLoading}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder={optsLoading ? 'Loading customers…' : 'Select customer'} />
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

          <div className="space-y-1.5">
            <span className="text-sm font-medium text-[#1a1b1c]">
              Bike source <span className="ml-0.5 text-[#92453e]">*</span>
            </span>
            <RadioGroup
              value={bikeSource}
              onValueChange={(v) => setBikeSource(v === 'walkin' ? 'walkin' : 'tracked')}
              className="grid gap-2 sm:grid-cols-2"
            >
              {BIKE_SOURCE_OPTIONS.map((opt) => (
                <label
                  key={opt.value}
                  htmlFor={`bike-source-${opt.value}`}
                  className={cn(
                    'flex cursor-pointer items-start gap-2.5 rounded-md border p-3 transition-colors',
                    bikeSource === opt.value
                      ? 'border-[#3681a6] bg-[#3681a6]/5'
                      : 'border-[#b8c8cf] hover:border-[#3681a6]/50',
                  )}
                >
                  <RadioGroupItem value={opt.value} id={`bike-source-${opt.value}`} className="mt-0.5" />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-[#1a1b1c]">{opt.title}</span>
                    <span className="block text-xs text-[#6f7578]">{opt.desc}</span>
                  </span>
                </label>
              ))}
            </RadioGroup>
          </div>

          {bikeSource === 'tracked' ? (
            <Field label="Tracked unit" required hint="Motorcycles from the showroom stock list.">
              <Select value={motorcycleId} onValueChange={setMotorcycleId} disabled={optsLoading}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={optsLoading ? 'Loading units…' : 'Select motorcycle'} />
                </SelectTrigger>
                <SelectContent>
                  {motorcycles.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.stockId} — {m.modelName}
                      {m.color ? ` (${m.color})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          ) : (
            <div className="grid gap-3 rounded-lg border border-[#b8c8cf] bg-white p-3 sm:grid-cols-2">
              <Field label="Brand" required>
                <Input
                  value={bikeBrand}
                  onChange={(e) => setBikeBrand(e.target.value)}
                  placeholder="e.g. Royal Enfield"
                  maxLength={60}
                />
              </Field>
              <Field label="Model" required>
                <Input
                  value={bikeModel}
                  onChange={(e) => setBikeModel(e.target.value)}
                  placeholder="e.g. Classic 350"
                  maxLength={60}
                />
              </Field>
              <Field label="Reg no">
                <Input
                  value={bikeRegNo}
                  onChange={(e) => setBikeRegNo(e.target.value)}
                  placeholder="e.g. BA 2 PA 1234"
                  maxLength={30}
                />
              </Field>
              <Field label="Engine no">
                <Input
                  value={bikeEngineNo}
                  onChange={(e) => setBikeEngineNo(e.target.value)}
                  placeholder="e.g. E123456"
                  maxLength={40}
                />
              </Field>
              <Field label="Color" className="sm:col-span-2">
                <Input
                  value={bikeColor}
                  onChange={(e) => setBikeColor(e.target.value)}
                  placeholder="Optional"
                  maxLength={40}
                />
              </Field>
              <p className="text-xs text-[#a18347] sm:col-span-2">Reg no or engine no — at least one is required.</p>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Technician" hint="Optional at intake.">
              <Select value={technicianId} onValueChange={setTechnicianId} disabled={optsLoading}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={optsLoading ? 'Loading…' : 'Unassigned'} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Unassigned</SelectItem>
                  {technicians.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.fullName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Odometer (km)">
              <Input
                type="number"
                min={0}
                value={odometerKm}
                onChange={(e) => setOdometerKm(e.target.value)}
                placeholder="e.g. 12480"
              />
            </Field>
            <Field label="Service type" required>
              <Select value={serviceType} onValueChange={(v) => setServiceType(v as ServiceType)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select service type" />
                </SelectTrigger>
                <SelectContent>
                  {SERVICE_TYPES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {serviceTypeLabel(s)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          <div className="space-y-2">
            <span className="text-sm font-medium text-[#1a1b1c]">Complaints</span>
            {complaints.map((row, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <Input
                  value={row}
                  maxLength={300}
                  onChange={(e) =>
                    setComplaints((prev) => prev.map((c, i) => (i === idx ? e.target.value : c)))
                  }
                  placeholder={idx === 0 ? 'e.g. Engine knocking above 4,000 rpm' : 'Another complaint (optional)'}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Remove complaint row"
                  disabled={complaints.length <= 1}
                  onClick={() => setComplaints((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <X className="h-4 w-4" aria-hidden />
                </Button>
              </div>
            ))}
            <div className="flex items-center justify-between">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={complaints.length >= 20}
                onClick={() => setComplaints((prev) => [...prev, ''])}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden /> Add complaint
              </Button>
              <p className="font-mono text-xs text-[#6f7578]">{complaints.length}/20 rows · 300 chars each</p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Labour description">
              <Textarea
                rows={2}
                value={laborDescription}
                onChange={(e) => setLaborDescription(e.target.value)}
                placeholder="e.g. Engine oil change + general tune-up"
              />
            </Field>
            <Field label="Labour charge (NPR)">
              <Input
                type="number"
                min={0}
                value={laborCharge}
                onChange={(e) => setLaborCharge(e.target.value)}
                placeholder="e.g. 950"
              />
            </Field>
          </div>

          <Field label="Internal notes">
            <Textarea
              rows={2}
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              placeholder="Notes for the workshop team — not shown to the customer"
            />
          </Field>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button className={BTN_ACCENT} onClick={submit} disabled={saving || optsLoading}>
            {saving && <InlineSpinner className="mr-1" />} Open job card
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Job card details sheet ───────────────────────────────────────────────

function JobCardDetailsSheet({
  jobCardId,
  onClose,
  onChanged,
}: {
  jobCardId: string | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [detail, setDetail] = useState<JobCardResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [technicians, setTechnicians] = useState<TechnicianResponse[]>([]);

  // Advance status
  const [nextStatus, setNextStatus] = useState('');
  const [advanceReason, setAdvanceReason] = useState('');
  const [collected, setCollected] = useState('');

  // Edit dialog
  const [editOpen, setEditOpen] = useState(false);
  const [editTech, setEditTech] = useState(NONE);
  const [editServiceType, setEditServiceType] = useState<ServiceType>('REGULAR_SERVICE');
  const [editOdo, setEditOdo] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editDiagnosis, setEditDiagnosis] = useState('');
  const [editLaborDesc, setEditLaborDesc] = useState('');
  const [editCharge, setEditCharge] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  // Add part dialog
  const [partOpen, setPartOpen] = useState(false);
  const [inventoryItems, setInventoryItems] = useState<InventoryItemListResponse[]>([]);
  const [partsLoading, setPartsLoading] = useState(false);
  const [partItem, setPartItem] = useState('');
  const [partQty, setPartQty] = useState('1');
  const [partPrice, setPartPrice] = useState('');
  const [partWarranty, setPartWarranty] = useState(false);
  const [partReason, setPartReason] = useState('');
  const [partError, setPartError] = useState<string | null>(null);

  // Add labour dialog
  const [labourOpen, setLabourOpen] = useState(false);
  const [labourOperation, setLabourOperation] = useState('');
  const [labourRateType, setLabourRateType] = useState<(typeof RATE_TYPES)[number]>('HOURLY');
  const [labourRate, setLabourRate] = useState('');
  const [labourHours, setLabourHours] = useState('');
  const [labourTech, setLabourTech] = useState(NONE);
  const [labourError, setLabourError] = useState<string | null>(null);

  const [mutating, setMutating] = useState(false);
  const [mutError, setMutError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!jobCardId) {
      setDetail(null);
      setLoadError(null);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const res = await jobCardService.get(jobCardId);
      setDetail(res);
    } catch (err) {
      setDetail(null);
      setLoadError(errMessage(err, 'Could not load the job card.'));
    } finally {
      setLoading(false);
    }
  }, [jobCardId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    if (!jobCardId) return;
    let cancelled = false;
    technicianService
      .list({ size: 50 })
      .then((res) => {
        if (!cancelled) setTechnicians(res.content);
      })
      .catch((err: unknown) => {
        toast.error(errMessage(err, 'Could not load technicians.'));
      });
    return () => {
      cancelled = true;
    };
  }, [jobCardId]);

  // Reset the advance form whenever the card (or its status) changes.
  useEffect(() => {
    setNextStatus('');
    setAdvanceReason('');
    setCollected('');
    setMutError(null);
  }, [detail?.id, detail?.status]);

  useEffect(() => {
    if (!partOpen) return;
    let cancelled = false;
    setPartsLoading(true);
    inventoryService
      .list({ size: 50 })
      .then((res) => {
        if (!cancelled) setInventoryItems(res.content);
      })
      .catch((err: unknown) => {
        toast.error(errMessage(err, 'Could not load inventory items.'));
      })
      .finally(() => {
        if (!cancelled) setPartsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [partOpen]);

  async function runMutation(action: () => Promise<unknown>, success: string): Promise<boolean> {
    setMutError(null);
    setMutating(true);
    try {
      await action();
      toast.success(success);
      await loadDetail();
      onChanged();
      return true;
    } catch (err) {
      const msg = errMessage(err, 'The workshop server rejected the change.');
      setMutError(msg);
      toast.error(msg);
      return false;
    } finally {
      setMutating(false);
    }
  }

  async function advanceNow() {
    if (!detail || !nextStatus) return;
    const balance = detail.total - detail.paidAmount;
    const body: AdvanceJobCardStatusRequest = { newStatus: nextStatus as JobCardStatus };
    const reason = advanceReason.trim();
    if (reason) body.reason = reason;
    if (nextStatus === 'DELIVERED' && balance > 0) {
      const amt = numOrNull(collected);
      if (amt === undefined || amt <= 0) {
        setMutError('Enter the amount collected from the customer — it must be greater than 0.');
        return;
      }
      if (amt > balance) {
        setMutError(`Collected amount cannot exceed the balance due (${formatNpr(balance)}).`);
        return;
      }
      body.collectedAmount = amt;
    }
    const ok = await runMutation(
      () => jobCardService.advanceStatus(detail.id, body),
      `Job card moved to ${jobStatusMeta(nextStatus as JobCardStatus).label}.`,
    );
    if (ok) {
      setNextStatus('');
      setAdvanceReason('');
      setCollected('');
    }
  }

  function openEdit() {
    if (!detail) return;
    setEditTech(detail.technicianId ?? NONE);
    setEditServiceType(detail.serviceType);
    setEditOdo(detail.odometerKm != null ? String(detail.odometerKm) : '');
    setEditTime(detail.timeSpentMinutes != null ? String(detail.timeSpentMinutes) : '');
    setEditCharge(String(detail.laborCharge));
    setEditDiagnosis(detail.diagnosis ?? '');
    setEditLaborDesc(detail.laborDescription ?? '');
    setEditNotes(detail.internalNotes ?? '');
    setEditError(null);
    setEditOpen(true);
  }

  async function saveEdit() {
    if (!detail) return;
    setEditError(null);
    const odo = numOrNull(editOdo);
    if (editOdo.trim() && (odo === undefined || odo < 0)) {
      setEditError('Odometer must be a non-negative number.');
      return;
    }
    const time = numOrNull(editTime);
    if (editTime.trim() && (time === undefined || time < 0)) {
      setEditError('Time spent must be a non-negative number.');
      return;
    }
    const charge = numOrNull(editCharge);
    if (editCharge.trim() && (charge === undefined || charge < 0)) {
      setEditError('Labour charge must be a non-negative number.');
      return;
    }

    const payload: UpdateJobCardRequest = { serviceType: editServiceType };
    if (editTech !== NONE) payload.technicianId = editTech;
    if (odo !== undefined) payload.odometerKm = odo;
    if (time !== undefined) payload.timeSpentMinutes = time;
    if (charge !== undefined) payload.laborCharge = charge;
    if (editDiagnosis.trim()) payload.diagnosis = editDiagnosis.trim();
    if (editLaborDesc.trim()) payload.laborDescription = editLaborDesc.trim();
    if (editNotes.trim()) payload.internalNotes = editNotes.trim();

    setMutating(true);
    try {
      await jobCardService.update(detail.id, payload);
      toast.success(`Job card ${detail.jobCardNo} updated.`);
      setEditOpen(false);
      await loadDetail();
      onChanged();
    } catch (err) {
      const msg = errMessage(err, 'Could not save the job card.');
      setEditError(msg);
      toast.error(msg);
    } finally {
      setMutating(false);
    }
  }

  function openPartDialog() {
    setPartItem('');
    setPartQty('1');
    setPartPrice('');
    setPartWarranty(false);
    setPartReason('');
    setPartError(null);
    setPartOpen(true);
  }

  async function savePart() {
    if (!detail) return;
    setPartError(null);
    if (!partItem) {
      setPartError('Choose the part from inventory.');
      return;
    }
    const qty = Number(partQty.trim());
    if (!Number.isInteger(qty) || qty < 1) {
      setPartError('Quantity must be a whole number of at least 1.');
      return;
    }
    const price = numOrNull(partPrice);
    if (partPrice.trim() && (price === undefined || price < 0)) {
      setPartError('Unit price must be a non-negative number.');
      return;
    }

    setMutating(true);
    try {
      await jobCardService.addPart(detail.id, {
        inventoryItemId: partItem,
        qty,
        unitPrice: price,
        isWarrantyPart: partWarranty || undefined,
        reason: partReason.trim() || undefined,
      });
      toast.success('Part added — stock deducted immediately.');
      setPartOpen(false);
      await loadDetail();
      onChanged();
    } catch (err) {
      const msg = errMessage(err, 'Could not add the part.');
      setPartError(msg);
      toast.error(msg);
    } finally {
      setMutating(false);
    }
  }

  function openLabourDialog() {
    setLabourOperation('');
    setLabourRateType('HOURLY');
    setLabourRate('');
    setLabourHours('');
    setLabourTech(NONE);
    setLabourError(null);
    setLabourOpen(true);
  }

  async function saveLabour() {
    if (!detail) return;
    setLabourError(null);
    if (!labourOperation.trim()) {
      setLabourError('Operation is required.');
      return;
    }
    const rate = numOrNull(labourRate);
    if (rate === undefined || rate < 0) {
      setLabourError('Rate must be a non-negative number.');
      return;
    }
    let hours: number | undefined;
    if (labourRateType === 'HOURLY') {
      const h = numOrNull(labourHours);
      if (h === undefined || h <= 0) {
        setLabourError('Hours spent is required for an hourly rate.');
        return;
      }
      hours = h;
    }
    const payload: AddJobCardLabourRequest = {
      operation: labourOperation.trim(),
      rate,
      hoursSpent: hours,
      rateType: labourRateType,
    };
    if (labourTech !== NONE) payload.technicianId = labourTech;

    setMutating(true);
    try {
      await jobCardService.addLabour(detail.id, payload);
      toast.success(
        labourRateType === 'HOURLY'
          ? `Labour saved — ${formatNpr(Math.round(rate * (hours ?? 0)))} charged (rate × hours).`
          : 'Labour saved.',
      );
      setLabourOpen(false);
      await loadDetail();
      onChanged();
    } catch (err) {
      const msg = errMessage(err, 'Could not save the labour line.');
      setLabourError(msg);
      toast.error(msg);
    } finally {
      setMutating(false);
    }
  }

  const balance = detail ? detail.total - detail.paidAmount : 0;
  const transitions = detail ? JOB_TRANSITIONS[detail.status] ?? [] : [];
  const editable = detail ? !LOCKED_STATUSES.includes(detail.status) : false;
  const canAddPart = detail ? !PART_LOCKED_STATUSES.includes(detail.status) : false;
  const canFinalize = detail ? detail.status === 'IN_PROGRESS' || detail.status === 'QUALITY_CHECK' : false;

  return (
    <Sheet
      open={jobCardId !== null}
      onOpenChange={(o) => {
        if (!o) {
          setEditOpen(false);
          setPartOpen(false);
          setLabourOpen(false);
          onClose();
        }
      }}
    >
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto sm:max-w-[800px]">
        {loading && !detail ? (
          <div className="p-4">
            <TableSkeleton rows={8} />
          </div>
        ) : loadError ? (
          <div className="p-4">
            <LoadError message={loadError} onRetry={() => void loadDetail()} />
          </div>
        ) : detail ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <SheetHeader className="border-b border-[#b8c8cf] pr-12">
              <SheetTitle className="flex flex-wrap items-center gap-2.5 font-mono text-lg text-[#1a1b1c]">
                {detail.jobCardNo}
                <MetaBadge {...jobStatusMeta(detail.status)} />
                {detail.warrantyClaim && <MetaBadge label="Warranty claim" tone="warn" />}
              </SheetTitle>
              <SheetDescription>
                {serviceTypeLabel(detail.serviceType)} · opened {formatDateTime(detail.createdAt)}
              </SheetDescription>
            </SheetHeader>

            <div className="flex-1 space-y-4 p-4 pr-10">
              {mutError && <ErrorBanner message={mutError} />}

              {/* Facts */}
              <div className="space-y-3 rounded-lg border border-[#b8c8cf] bg-white p-4">
                <h3 className="font-serif text-sm font-semibold text-[#1a1b1c]">Job details</h3>
                <InfoRow label="Customer">
                  <span className="font-medium">{detail.customerName}</span>
                  <span className="ml-2 font-mono text-xs text-[#6f7578]">{detail.customerPhone}</span>
                </InfoRow>
                <InfoRow label="Bike">
                  {detail.bikeBrand ? (
                    <span>
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Bike className="h-4 w-4 text-[#2b6a8a]" aria-hidden />
                        {detail.bikeBrand} {detail.bikeModel}
                      </span>
                      <span className="mt-0.5 block font-mono text-xs text-[#6f7578]">
                        {[detail.bikeRegNo, detail.bikeEngineNo, detail.bikeColor].filter(Boolean).join(' · ') ||
                          'No reg / engine no'}
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[#6f7578]">
                      <Bike className="h-4 w-4" aria-hidden /> Walk-in bike — details captured at intake
                    </span>
                  )}
                </InfoRow>
                <InfoRow label="Odometer">
                  {detail.odometerKm != null ? (
                    <span className="font-mono">{detail.odometerKm.toLocaleString('en-IN')} km</span>
                  ) : (
                    '—'
                  )}
                </InfoRow>
                <InfoRow label="Service advisor">{detail.serviceAdvisorName ?? '—'}</InfoRow>
                <InfoRow label="Technician">
                  {detail.technicianName ?? <span className="text-[#6f7578]">Unassigned</span>}
                </InfoRow>
                <InfoRow label="Service type">{serviceTypeLabel(detail.serviceType)}</InfoRow>
                <InfoRow label="Time spent">
                  {detail.timeSpentMinutes != null ? (
                    <span className="font-mono">{detail.timeSpentMinutes.toLocaleString('en-IN')} min</span>
                  ) : (
                    '—'
                  )}
                </InfoRow>
                <InfoRow label="Complaints">
                  {detail.complaints && detail.complaints.length > 0 ? (
                    <ul className="list-disc space-y-1 pl-4">
                      {detail.complaints.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  ) : (
                    '—'
                  )}
                </InfoRow>
                <InfoRow label="Diagnosis">{detail.diagnosis ?? '—'}</InfoRow>
                <InfoRow label="Labour">{detail.laborDescription ?? '—'}</InfoRow>
                {detail.internalNotes && (
                  <InfoRow label="Internal notes">
                    <span className="inline-block rounded bg-[#a18347]/10 px-2 py-1 text-xs text-[#7d6436]">
                      {detail.internalNotes}
                    </span>
                  </InfoRow>
                )}
              </div>

              {/* Billing */}
              <div className="space-y-3 rounded-lg border border-[#b8c8cf] bg-white p-4">
                <h3 className="font-serif text-sm font-semibold text-[#1a1b1c]">Billing</h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <MoneyTile label="Parts total" value={formatNpr(detail.partsTotal)} />
                  <MoneyTile label="Labour charge" value={formatNpr(detail.laborCharge)} />
                  <MoneyTile label="Bill total" value={formatNpr(detail.total)} emphasis />
                  <MoneyTile label="Paid" value={formatNpr(detail.paidAmount)} />
                </div>
                {balance > 0 ? (
                  <p className="text-sm text-[#a18347]">
                    Balance due <span className="font-mono font-semibold">{formatNpr(balance)}</span> — collect it
                    before delivery.
                  </p>
                ) : (
                  <p className="text-sm text-[#46875c]">Bill fully paid — no balance due.</p>
                )}
              </div>

              {/* Parts */}
              <div className="space-y-3 rounded-lg border border-[#b8c8cf] bg-white p-4">
                <h3 className="font-serif text-sm font-semibold text-[#1a1b1c]">Parts used</h3>
                {detail.parts.length === 0 ? (
                  <p className="text-sm text-[#6f7578]">No parts added yet.</p>
                ) : (
                  <div className="overflow-hidden rounded-md border border-[#b8c8cf]">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-[#eff0f1]/60 hover:bg-[#eff0f1]/60">
                          <TableHead>Part</TableHead>
                          <TableHead className="text-right">Qty</TableHead>
                          <TableHead className="text-right">Unit price</TableHead>
                          <TableHead className="text-right">Line total</TableHead>
                          <TableHead>Flags</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detail.parts.map((p) => (
                          <TableRow key={p.id}>
                            <TableCell className="max-w-[220px] whitespace-normal">
                              <span className="block text-sm font-medium text-[#1a1b1c]">{p.description}</span>
                              {p.partNo && <span className="block font-mono text-xs text-[#6f7578]">{p.partNo}</span>}
                            </TableCell>
                            <TableCell className="text-right font-mono text-sm">{p.qty}</TableCell>
                            <TableCell className="text-right font-mono text-sm">{formatNpr(p.unitPrice)}</TableCell>
                            <TableCell className="text-right font-mono text-sm">{formatNpr(p.lineTotal)}</TableCell>
                            <TableCell>
                              <span className="flex flex-wrap items-center gap-1.5">
                                {p.isWarrantyPart && <MetaBadge label="Warranty" tone="info" />}
                                {p.stockDeducted && (
                                  <span
                                    className="inline-flex items-center gap-1 text-xs font-medium text-[#46875c]"
                                    title="Stock deducted"
                                  >
                                    <Check className="h-3.5 w-3.5" aria-hidden /> Stock
                                  </span>
                                )}
                              </span>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
                <p className="text-xs text-[#6f7578]">
                  Warranty parts are excluded from the bill, but their stock is still deducted.
                </p>
              </div>

              {/* Actions */}
              <div className="space-y-3 rounded-lg border border-[#b8c8cf] bg-white p-4">
                <h3 className="font-serif text-sm font-semibold text-[#1a1b1c]">Workshop actions</h3>

                {transitions.length > 0 ? (
                  <div className="space-y-3 rounded-md border border-[#b8c8cf] bg-[#eff0f1]/50 p-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Next status" required>
                        <Select value={nextStatus} onValueChange={setNextStatus}>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Choose next status" />
                          </SelectTrigger>
                          <SelectContent>
                            {transitions.map((s) => (
                              <SelectItem key={s} value={s}>
                                {jobStatusMeta(s).label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </Field>
                      <Field label="Reason" hint="Needed for cancellations; optional otherwise.">
                        <Input
                          value={advanceReason}
                          onChange={(e) => setAdvanceReason(e.target.value)}
                          maxLength={300}
                          placeholder="Why is the status changing?"
                        />
                      </Field>
                    </div>
                    {nextStatus === 'DELIVERED' &&
                      (balance > 0 ? (
                        <Field
                          label="Collected amount (NPR)"
                          required
                          hint={`Balance due ${formatNpr(balance)} — the customer must settle it before delivery.`}
                        >
                          <Input
                            type="number"
                            min={1}
                            max={balance}
                            value={collected}
                            onChange={(e) => setCollected(e.target.value)}
                            placeholder={`Up to ${balance.toLocaleString('en-IN')}`}
                          />
                        </Field>
                      ) : (
                        <p className="text-xs text-[#46875c]">Bill fully paid — no collection needed for delivery.</p>
                      ))}
                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        className={BTN_ACCENT}
                        disabled={!nextStatus || mutating}
                        onClick={() => void advanceNow()}
                      >
                        {mutating && <InlineSpinner className="mr-1" />} Advance to{' '}
                        {nextStatus ? jobStatusMeta(nextStatus as JobCardStatus).label : 'next status'}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-[#6f7578]">
                    This card is {jobStatusMeta(detail.status).label.toLowerCase()} — no further status transitions.
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {editable && (
                    <Button size="sm" variant="outline" onClick={openEdit} disabled={mutating}>
                      <ClipboardList className="h-3.5 w-3.5" aria-hidden /> Edit card
                    </Button>
                  )}
                  {canAddPart && (
                    <Button size="sm" variant="outline" onClick={openPartDialog} disabled={mutating}>
                      <Plus className="h-3.5 w-3.5" aria-hidden /> Add part
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={openLabourDialog} disabled={mutating}>
                    <Plus className="h-3.5 w-3.5" aria-hidden /> Add labour
                  </Button>
                  {canFinalize && (
                    <ConfirmButton
                      title={`Finalize ${detail.jobCardNo}?`}
                      description="Locks the card, bills the remaining labour and creates the customer invoice. This cannot be undone."
                      confirmLabel="Finalize job card"
                      destructive={false}
                      trigger={
                        <Button size="sm" variant="outline" className="text-[#2b6a8a]" disabled={mutating}>
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Finalize
                        </Button>
                      }
                      onConfirm={() => {
                        void runMutation(
                          () => jobCardService.finalize(detail.id),
                          `Job card ${detail.jobCardNo} finalized — invoice created.`,
                        );
                      }}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* Edit card dialog */}
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-[620px]">
            <DialogHeader>
              <DialogTitle className="font-serif text-lg text-[#1a1b1c]">Edit {detail?.jobCardNo}</DialogTitle>
              <DialogDescription>
                Update the assignment, diagnosis and labour figures while the card is still open.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Technician">
                <Select value={editTech} onValueChange={setEditTech}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Unassigned" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Unassigned</SelectItem>
                    {technicians.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.fullName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Service type" required>
                <Select value={editServiceType} onValueChange={(v) => setEditServiceType(v as ServiceType)}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select service type" />
                  </SelectTrigger>
                  <SelectContent>
                    {SERVICE_TYPES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {serviceTypeLabel(s)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Odometer (km)">
                <Input type="number" min={0} value={editOdo} onChange={(e) => setEditOdo(e.target.value)} />
              </Field>
              <Field label="Time spent (minutes)">
                <Input type="number" min={0} value={editTime} onChange={(e) => setEditTime(e.target.value)} />
              </Field>
              <Field label="Diagnosis" className="sm:col-span-2">
                <Textarea
                  rows={2}
                  value={editDiagnosis}
                  onChange={(e) => setEditDiagnosis(e.target.value)}
                  placeholder="What the technician found"
                />
              </Field>
              <Field label="Labour description" className="sm:col-span-2">
                <Textarea rows={2} value={editLaborDesc} onChange={(e) => setEditLaborDesc(e.target.value)} />
              </Field>
              <Field label="Labour charge (NPR)">
                <Input type="number" min={0} value={editCharge} onChange={(e) => setEditCharge(e.target.value)} />
              </Field>
              <Field label="Internal notes" className="sm:col-span-2">
                <Textarea rows={2} value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
              </Field>
            </div>
            {editError && <ErrorBanner message={editError} />}
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditOpen(false)} disabled={mutating}>
                Cancel
              </Button>
              <Button className={BTN_ACCENT} onClick={() => void saveEdit()} disabled={mutating}>
                {mutating && <InlineSpinner className="mr-1" />} Save changes
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Add part dialog */}
        <Dialog open={partOpen} onOpenChange={setPartOpen}>
          <DialogContent className="sm:max-w-[520px]">
            <DialogHeader>
              <DialogTitle className="font-serif text-lg text-[#1a1b1c]">Add part to {detail?.jobCardNo}</DialogTitle>
              <DialogDescription>Pick the item from inventory — stock is deducted immediately.</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <Field label="Inventory item" required>
                <Select
                  value={partItem}
                  onValueChange={(v) => {
                    setPartItem(v);
                    const item = inventoryItems.find((i) => i.id === v);
                    if (item) setPartPrice(String(item.sellingPrice));
                  }}
                  disabled={partsLoading}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={partsLoading ? 'Loading inventory…' : 'Select part'} />
                  </SelectTrigger>
                  <SelectContent>
                    {inventoryItems.map((i) => (
                      <SelectItem key={i.id} value={i.id}>
                        {i.name} · {i.sku} ({i.qtyOnHand} in stock)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Quantity" required>
                  <Input type="number" min={1} step={1} value={partQty} onChange={(e) => setPartQty(e.target.value)} />
                </Field>
                <Field label="Unit price (NPR)" hint="Prefilled with the selling price.">
                  <Input
                    type="number"
                    min={0}
                    value={partPrice}
                    onChange={(e) => setPartPrice(e.target.value)}
                    placeholder="e.g. 450"
                  />
                </Field>
              </div>
              <Field label="Reason">
                <Input
                  value={partReason}
                  onChange={(e) => setPartReason(e.target.value)}
                  maxLength={300}
                  placeholder="Why this part is used (optional)"
                />
              </Field>
              <label
                htmlFor="part-warranty"
                className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-[#b8c8cf] bg-white p-3"
              >
                <span>
                  <span className="block text-sm font-medium text-[#1a1b1c]">Warranty part</span>
                  <span className="block text-xs text-[#6f7578]">
                    Excluded from the bill, but stock is still deducted.
                  </span>
                </span>
                <Switch id="part-warranty" checked={partWarranty} onCheckedChange={setPartWarranty} />
              </label>
              {partError && <ErrorBanner message={partError} />}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setPartOpen(false)} disabled={mutating}>
                Cancel
              </Button>
              <Button className={BTN_ACCENT} onClick={() => void savePart()} disabled={mutating || partsLoading}>
                {mutating && <InlineSpinner className="mr-1" />} Add part
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Add labour dialog */}
        <Dialog open={labourOpen} onOpenChange={setLabourOpen}>
          <DialogContent className="sm:max-w-[520px]">
            <DialogHeader>
              <DialogTitle className="font-serif text-lg text-[#1a1b1c]">
                Add labour to {detail?.jobCardNo}
              </DialogTitle>
              <DialogDescription>Saves (upserts) the job card&apos;s single labour line.</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <Field label="Operation" required>
                <Input
                  value={labourOperation}
                  onChange={(e) => setLabourOperation(e.target.value)}
                  maxLength={120}
                  placeholder="e.g. Engine oil change"
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Rate type" hint="Hourly charges rate × hours; flat charges the rate as-is.">
                  <Select
                    value={labourRateType}
                    onValueChange={(v) => setLabourRateType(v === 'FLAT' ? 'FLAT' : 'HOURLY')}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {RATE_TYPES.map((rt) => (
                        <SelectItem key={rt} value={rt}>
                          {humanize(rt)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Rate (NPR)" required>
                  <Input
                    type="number"
                    min={0}
                    value={labourRate}
                    onChange={(e) => setLabourRate(e.target.value)}
                    placeholder="e.g. 350"
                  />
                </Field>
                <Field label="Hours spent" required={labourRateType === 'HOURLY'}>
                  <Input
                    type="number"
                    min={0.25}
                    step={0.25}
                    value={labourHours}
                    onChange={(e) => setLabourHours(e.target.value)}
                    placeholder={labourRateType === 'HOURLY' ? 'e.g. 1.5' : 'Not needed for flat rates'}
                    disabled={labourRateType !== 'HOURLY'}
                  />
                </Field>
                <Field label="Technician" hint="Optional.">
                  <Select value={labourTech} onValueChange={setLabourTech}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Unassigned" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>Unassigned</SelectItem>
                      {technicians.map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.fullName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              {labourError && <ErrorBanner message={labourError} />}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setLabourOpen(false)} disabled={mutating}>
                Cancel
              </Button>
              <Button className={BTN_ACCENT} onClick={() => void saveLabour()} disabled={mutating}>
                {mutating && <InlineSpinner className="mr-1" />} Save labour
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </SheetContent>
    </Sheet>
  );
}

// ─── TAB B — Technicians ──────────────────────────────────────────────────

function TechniciansTab() {
  const [searchInput, setSearchInput] = useState('');
  const search = useDebounced(searchInput);
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [data, setData] = useState<NormalizedPage<TechnicianResponse> | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await technicianService.list({ q: search || undefined, page: page - 1, size: PAGE_SIZE });
      setData(res);
    } catch (err) {
      setLoadError(errMessage(err, 'Could not load technicians.'));
    } finally {
      setLoading(false);
    }
  }, [search, page, version]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [search]);

  const rows = data?.content ?? [];
  const totalPages = data?.totalPages ?? 1;
  const totalElements = data?.totalElements ?? 0;

  async function removeTechnician(t: TechnicianResponse) {
    try {
      await technicianService.remove(t.id);
      toast.success(`${t.fullName} removed from the roster.`);
      setVersion((v) => v + 1);
    } catch (err) {
      toast.error(errMessage(err, 'Could not delete the technician.'));
    }
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-end gap-2 rounded-lg border border-[#b8c8cf] bg-white p-3 shadow-sm">
        <Field label="Search" className="min-w-[240px] flex-1">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6f7578]"
              aria-hidden
            />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Technician name or phone…"
              className="pl-8"
            />
          </div>
        </Field>
        <Button className={BTN_ACCENT} onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden /> Add technician
        </Button>
      </div>

      {/* List */}
      <AdminSection title="Technicians" description="Workshop roster for job card and labour assignments.">
        {loadError ? (
          <LoadError message={loadError} onRetry={() => void load()} />
        ) : loading && !data ? (
          <TableSkeleton rows={5} />
        ) : rows.length === 0 ? (
          <AdminEmpty
            icon={Wrench}
            title="No technicians found"
            hint="Add workshop technicians so they can be assigned to job cards."
          />
        ) : (
          <>
            <div
              className={cn(
                'overflow-hidden rounded-lg border border-[#b8c8cf] bg-white shadow-sm',
                loading && 'opacity-60',
              )}
            >
              <Table>
                <TableHeader>
                  <TableRow className="bg-[#eff0f1]/60 hover:bg-[#eff0f1]/60">
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="text-sm font-medium text-[#1a1b1c]">{t.fullName}</TableCell>
                      <TableCell className="font-mono text-sm text-[#1a1b1c]">
                        {t.phone ?? <span className="text-[#6f7578]">—</span>}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm text-[#6f7578]">
                        {formatDate(t.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <ConfirmButton
                          title={`Delete ${t.fullName}?`}
                          description="Removes the technician from the roster. Past job cards keep their history."
                          confirmLabel="Delete technician"
                          trigger={
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-[#92453e] hover:bg-[#92453e]/10 hover:text-[#92453e]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
                            </Button>
                          }
                          onConfirm={() => {
                            void removeTechnician(t);
                          }}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <Pager
              page={page}
              totalPages={totalPages}
              totalElements={totalElements}
              loading={loading}
              onPage={setPage}
            />
          </>
        )}
      </AdminSection>

      <CreateTechnicianDialog open={createOpen} onOpenChange={setCreateOpen} onCreated={() => setVersion((v) => v + 1)} />
    </div>
  );
}

// ─── Create technician dialog ─────────────────────────────────────────────

function CreateTechnicianDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onCreated: () => void;
}) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function submit() {
    setFormError(null);
    if (!fullName.trim()) {
      setFormError('Technician name is required.');
      return;
    }
    if (phone.trim() && !isValidNepalPhone(phone)) {
      setFormError('Enter a valid Nepali phone number — or leave it blank.');
      return;
    }
    setSaving(true);
    technicianService
      .create({ fullName: fullName.trim(), phone: phone.trim() || undefined })
      .then((t) => {
        toast.success(`${t.fullName} added to the workshop roster.`);
        setFullName('');
        setPhone('');
        onOpenChange(false);
        onCreated();
      })
      .catch((err: unknown) => {
        const msg = errMessage(err, 'Could not add the technician.');
        setFormError(msg);
        toast.error(msg);
      })
      .finally(() => setSaving(false));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle className="font-serif text-lg text-[#1a1b1c]">Add technician</DialogTitle>
          <DialogDescription>Technicians can be assigned to job cards and labour lines.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {formError && <ErrorBanner message={formError} />}
          <Field label="Full name" required>
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Bikash Tamang"
              maxLength={120}
            />
          </Field>
          <Field label="Phone" hint="Optional — workshop contact number.">
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="98XXXXXXXX"
              inputMode="tel"
              maxLength={20}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button className={BTN_ACCENT} onClick={submit} disabled={saving}>
            {saving && <InlineSpinner className="mr-1" />} Add technician
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
