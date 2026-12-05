'use client';

// CRM module: website/WhatsApp/walk-in inquiries + test-ride bookings.
// Talks to the Spring backend through inquiryService / testRideService only
// (plus userService.list() for the ADMIN-only assignment picker).

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Bike,
  CalendarClock,
  ClipboardList,
  Inbox,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  TriangleAlert,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useApp } from '@/components/providers/AppProvider';
import { inquiryService, testRideService, userService } from '@/lib/backend/services';
import { ApiError, type NormalizedPage } from '@/lib/backend/client';
import { humanize, inquiryStatusMeta, testRideStatusMeta } from '@/lib/backend/labels';
import { AdminEmpty, AdminSection, Field, InlineSpinner, MetaBadge, TableSkeleton } from '../shared';
import { formatDate, formatDateTime, todayIso } from '@/lib/format';
import { cn } from '@/lib/utils';
import type {
  InquiryResponse,
  InquiryStatus,
  TestRideResponse,
  TestRideStatus,
  UpdateInquiryRequest,
  UpdateTestRideRequest,
  UserManagementSummary,
} from '@/lib/backend/types';

// ─── Constants ────────────────────────────────────────────────────────────

const PAGE_SIZE = 10;
const UTC_DAY_START = 'T00:00:00.000Z';
const UTC_DAY_END = 'T23:59:59.999Z';
const DEFAULT_RANGE_DAYS = 14;

const INQUIRY_STATUSES: readonly InquiryStatus[] = [
  'NEW', 'ACKNOWLEDGED', 'IN_PROGRESS', 'TEST_RIDE_BOOKED', 'CONVERTED',
  'LOST', 'LOST_TO_COMPETITOR', 'NURTURING', 'DUPLICATE', 'INVALID',
] as const;

const TEST_RIDE_STATUSES: readonly TestRideStatus[] = [
  'REQUESTED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED',
  'NO_SHOW', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_SHOWROOM',
] as const;

// ─── Helpers ──────────────────────────────────────────────────────────────

function apiMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback;
}

function truncate(text: string, max = 80): string {
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

/** Nepali phone → `wa.me/977XXXXXXXXXX`: strip a leading 0 or 977, then prefix 977. */
function whatsappHref(phone: string): string {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('977')) digits = digits.slice(3);
  if (digits.startsWith('0')) digits = digits.slice(1);
  return `https://wa.me/977${digits}`;
}

function dayStartIso(date: string): string {
  return `${date}${UTC_DAY_START}`;
}

function dayEndIso(date: string): string {
  return `${date}${UTC_DAY_END}`;
}

function addDaysIso(date: string, days: number): string {
  const d = new Date(`${date}${UTC_DAY_START}`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Follow-up instant is overdue when it lies in the past. */
function isOverdue(iso: string | null): boolean {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  return !Number.isNaN(t) && t < Date.now();
}

/** ISO instant → datetime-local input value (browser-local time). */
function isoToLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState<T>(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/** Label / value row used inside detail sheets. */
function MetaRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-[#b8c8cf]/70 py-1.5 last:border-b-0">
      <span className="shrink-0 text-xs font-medium uppercase tracking-wide text-[#6f7578]">{label}</span>
      <span className="min-w-0 text-right text-sm text-[#1a1b1c]">{children}</span>
    </div>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-[#92453e]/30 bg-[#92453e]/10 px-3 py-2 text-sm text-[#7a3932]">
      <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden />
      <span>{message}</span>
    </div>
  );
}

// ─── Tab A: Inquiries ─────────────────────────────────────────────────────

interface InquiryFormState {
  status: InquiryStatus;
  followUpAt: string; // datetime-local input value
  outcomeNotes: string;
}

function InquiriesTab() {
  const { user } = useApp();
  const isAdmin = user?.roles?.includes('ADMIN') ?? false;

  // Toolbar state
  const [status, setStatus] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const query = useDebounced(search.trim().toLowerCase());
  const [page, setPage] = useState(0);

  // List state
  const [pageData, setPageData] = useState<NormalizedPage<InquiryResponse> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Detail sheet state
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<InquiryResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [form, setForm] = useState<InquiryFormState>({ status: 'NEW', followUpAt: '', outcomeNotes: '' });
  const [saving, setSaving] = useState(false);
  const [staff, setStaff] = useState<UserManagementSummary[]>([]);
  const [assignee, setAssignee] = useState('');
  const [assigning, setAssigning] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPageData(
        await inquiryService.list({
          status: status === 'ALL' ? undefined : status,
          page,
          size: PAGE_SIZE,
        }),
      );
    } catch (err) {
      setError(apiMessage(err, 'Could not load inquiries — check the connection and try again.'));
    } finally {
      setLoading(false);
    }
  }, [status, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const fetchDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    setDetailError(null);
    try {
      setDetail(await inquiryService.get(id));
    } catch (err) {
      setDetailError(apiMessage(err, 'Could not load the inquiry.'));
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    setDetail(null);
    if (detailId) void fetchDetail(detailId);
  }, [detailId, fetchDetail]);

  // Sync the manage form when a detail arrives.
  useEffect(() => {
    if (!detail) return;
    setForm({
      status: detail.status,
      followUpAt: isoToLocalInput(detail.followUpAt),
      outcomeNotes: detail.outcomeNotes ?? '',
    });
    setAssignee(detail.assignedTo ?? '');
  }, [detail]);

  // ADMIN-only: active staff for the assignment picker.
  useEffect(() => {
    if (!detailId || !isAdmin) return;
    let cancelled = false;
    userService
      .list()
      .then((users) => {
        if (!cancelled) setStaff(users.filter((u) => u.isActive));
      })
      .catch(() => {
        if (!cancelled) setStaff([]);
      });
    return () => {
      cancelled = true;
    };
  }, [detailId, isAdmin]);

  const reload = useCallback(async () => {
    await load();
    if (detailId) await fetchDetail(detailId);
  }, [load, detailId, fetchDetail]);

  // Client-side search on the current page only (backend has no search param).
  const visible = useMemo(() => {
    const content = pageData?.content ?? [];
    if (!query) return content;
    return content.filter((r) =>
      [r.customerName, r.customerPhone, r.subjectType, r.message, r.channel, r.status, r.assignedToName]
        .some((v) => typeof v === 'string' && v.toLowerCase().includes(query)),
    );
  }, [pageData, query]);

  async function saveInquiry() {
    if (!detail) return;
    setSaving(true);
    try {
      const notes = form.outcomeNotes.trim();
      const body: UpdateInquiryRequest = {
        status: form.status,
        outcomeNotes: notes ? notes : undefined,
        followUpAt: form.followUpAt ? new Date(form.followUpAt).toISOString() : undefined,
      };
      await inquiryService.update(detail.id, body);
      toast.success('Inquiry updated.');
      await reload();
    } catch (err) {
      toast.error(apiMessage(err, 'Update failed — please try again.'));
    } finally {
      setSaving(false);
    }
  }

  async function assignInquiry() {
    if (!detail || !assignee) return;
    setAssigning(true);
    try {
      await inquiryService.assign(detail.id, { assignedTo: assignee });
      toast.success(`Assigned to ${staff.find((u) => u.id === assignee)?.fullName ?? 'team member'}.`);
      await reload();
    } catch (err) {
      toast.error(apiMessage(err, 'Assignment failed — please try again.'));
    } finally {
      setAssigning(false);
    }
  }

  const totalPages = Math.max(pageData?.totalPages ?? 1, 1);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v);
            setPage(0);
          }}
        >
          <SelectTrigger className="w-[200px]" aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="max-h-80">
            <SelectItem value="ALL">All statuses</SelectItem>
            {INQUIRY_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {inquiryStatusMeta(s).label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="relative min-w-0 flex-1 sm:max-w-[280px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6f7578]" aria-hidden />
          <Input
            type="search"
            aria-label="Search inquiries on this page"
            placeholder="Search this page…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>

        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading} className="ml-auto">
          <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} aria-hidden />
          Refresh
        </Button>
      </div>

      {/* List + states */}
      {error ? (
        <div className="space-y-3">
          <AdminEmpty icon={TriangleAlert} title="Couldn’t load inquiries" hint={error} />
          <div className="flex justify-center">
            <Button variant="outline" size="sm" onClick={() => void load()}>Try again</Button>
          </div>
        </div>
      ) : loading ? (
        <TableSkeleton rows={6} />
      ) : visible.length === 0 ? (
        <AdminEmpty
          icon={Inbox}
          title="No inquiries found"
          hint={
            query
              ? `Nothing on page ${page + 1} matches “${search.trim()}” — the search covers the current page only.`
              : 'Website, WhatsApp and walk-in inquiries will appear here as they come in.'
          }
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-[#b8c8cf] bg-white shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="bg-[#eff0f1] hover:bg-[#eff0f1]">
                <TableHead>Customer</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Message</TableHead>
                <TableHead>Assigned</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Received</TableHead>
                <TableHead>Follow-up</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((r) => {
                const overdue = isOverdue(r.followUpAt);
                const meta = inquiryStatusMeta(r.status);
                return (
                  <TableRow key={r.id}>
                    <TableCell>
                      <p className="font-medium text-[#1a1b1c]">{r.customerName}</p>
                      <p className="font-mono text-xs text-[#6f7578]">{r.customerPhone}</p>
                    </TableCell>
                    <TableCell>
                      <MetaBadge label={humanize(r.channel)} tone="neutral" />
                    </TableCell>
                    <TableCell className="text-sm text-[#334650]">{humanize(r.subjectType)}</TableCell>
                    <TableCell className="max-w-[220px] truncate text-sm text-[#6f7578]" title={r.message}>
                      {truncate(r.message, 80)}
                    </TableCell>
                    <TableCell className="text-sm text-[#334650]">
                      {r.assignedToName ?? <span className="italic text-[#6f7578]">Unassigned</span>}
                    </TableCell>
                    <TableCell>
                      <MetaBadge label={meta.label} tone={meta.tone} />
                    </TableCell>
                    <TableCell className="font-mono text-xs text-[#6f7578]">{formatDateTime(r.createdAt)}</TableCell>
                    <TableCell>
                      {r.followUpAt ? (
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 font-mono text-xs',
                            overdue ? 'text-[#a18347]' : 'text-[#334650]',
                          )}
                          title={overdue ? 'Follow-up overdue' : undefined}
                        >
                          {formatDate(r.followUpAt)}
                          {overdue && <CalendarClock className="h-3.5 w-3.5" aria-hidden />}
                        </span>
                      ) : (
                        <span className="text-sm text-[#b8c8cf]">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" onClick={() => setDetailId(r.id)}>
                        Open details
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#b8c8cf] px-3 py-2.5">
            <p className="font-mono text-xs text-[#6f7578]">
              Page {page + 1} of {totalPages} · {pageData?.totalElements ?? 0} inquiries
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={loading || page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={loading || (pageData?.last ?? true)}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Details sheet */}
      <Sheet open={detailId !== null} onOpenChange={(open) => { if (!open) setDetailId(null); }}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[600px]">
          <SheetHeader className="border-b border-[#b8c8cf] bg-white px-5 pb-4 pt-5">
            <SheetTitle className="font-serif text-xl text-[#1a1b1c]">{detail?.customerName ?? 'Inquiry'}</SheetTitle>
            <SheetDescription className="text-sm text-[#6f7578]">
              {detail
                ? `${humanize(detail.subjectType)} inquiry · received ${formatDateTime(detail.createdAt)}`
                : 'Loading inquiry…'}
            </SheetDescription>
          </SheetHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[#eff0f1]/40 px-5 py-4">
            {detailError && <ErrorBanner message={detailError} />}
            {detailLoading && !detail && <TableSkeleton rows={6} />}

            {detail && (
              <>
                {/* Customer block */}
                <div className="rounded-lg border border-[#b8c8cf] bg-white p-4 shadow-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`tel:${detail.customerPhone}`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#b8c8cf] bg-white px-2.5 py-1.5 font-mono text-sm text-[#2b6a8a] transition-colors hover:border-[#3681a6]"
                    >
                      <Phone className="h-3.5 w-3.5" aria-hidden />
                      {detail.customerPhone}
                    </a>
                    <a
                      href={whatsappHref(detail.customerPhone)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#46875c]/30 bg-[#46875c]/10 px-2.5 py-1.5 text-sm font-medium text-[#356b47] transition-colors hover:border-[#46875c]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden />
                      WhatsApp
                    </a>
                  </div>

                  <div className="mt-3">
                    <MetaRow label="Status">
                      <MetaBadge
                        label={inquiryStatusMeta(detail.status).label}
                        tone={inquiryStatusMeta(detail.status).tone}
                      />
                    </MetaRow>
                    <MetaRow label="Channel">
                      <MetaBadge label={humanize(detail.channel)} tone="neutral" />
                    </MetaRow>
                    <MetaRow label="Subject">{humanize(detail.subjectType)}</MetaRow>
                    <MetaRow label="Interested in">{detail.variantName ?? '—'}</MetaRow>
                    <MetaRow label="Assigned">
                      {detail.assignedToName ?? <span className="italic text-[#6f7578]">Unassigned</span>}
                    </MetaRow>
                    <MetaRow label="Received">
                      <span className="font-mono text-xs">{formatDateTime(detail.createdAt)}</span>
                    </MetaRow>
                    <MetaRow label="Acknowledged">
                      {detail.acknowledgedAt ? (
                        <span className="font-mono text-xs">{formatDateTime(detail.acknowledgedAt)}</span>
                      ) : (
                        '—'
                      )}
                    </MetaRow>
                    <MetaRow label="Follow-up">
                      {detail.followUpAt ? (
                        <span
                          className={cn(
                            'font-mono text-xs',
                            isOverdue(detail.followUpAt) ? 'text-[#a18347]' : 'text-[#334650]',
                          )}
                        >
                          {formatDate(detail.followUpAt)}
                          {isOverdue(detail.followUpAt) ? ' · overdue' : ''}
                        </span>
                      ) : (
                        '—'
                      )}
                    </MetaRow>
                  </div>

                  {detail.motorcycleStockId && (
                    <p className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-black/5 px-2 py-1 font-mono text-xs text-[#4b5257]">
                      <Bike className="h-3.5 w-3.5" aria-hidden />
                      Referenced stock: {detail.motorcycleStockId}
                    </p>
                  )}

                  <blockquote className="mt-3 border-l-2 border-[#3681a6] bg-[#eff0f1] px-3 py-2 text-sm leading-relaxed text-[#1a1b1c]">
                    {detail.message || 'No message left.'}
                  </blockquote>
                </div>

                {/* Manage form */}
                <div className="rounded-lg border border-[#b8c8cf] bg-white p-4 shadow-sm">
                  <p className="font-serif text-sm font-semibold text-[#1a1b1c]">Manage</p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <Field label="Status">
                      <Select
                        value={form.status}
                        onValueChange={(v) => setForm((f) => ({ ...f, status: v as InquiryStatus }))}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="max-h-80">
                          {INQUIRY_STATUSES.map((s) => (
                            <SelectItem key={s} value={s}>
                              {inquiryStatusMeta(s).label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="Follow-up at" hint="Reminder timestamp — saved to the backend in UTC">
                      <Input
                        type="datetime-local"
                        value={form.followUpAt}
                        onChange={(e) => setForm((f) => ({ ...f, followUpAt: e.target.value }))}
                      />
                    </Field>
                  </div>
                  <Field label="Outcome notes" className="mt-3">
                    <Textarea
                      rows={3}
                      value={form.outcomeNotes}
                      onChange={(e) => setForm((f) => ({ ...f, outcomeNotes: e.target.value }))}
                      placeholder="What happened on the last contact?"
                    />
                  </Field>
                  <Button
                    onClick={() => void saveInquiry()}
                    disabled={saving}
                    className="mt-3 bg-[#3681a6] text-white hover:bg-[#2b6a8a]"
                  >
                    {saving && <InlineSpinner className="mr-2" />}
                    Save changes
                  </Button>
                </div>

                {/* Assignment */}
                <div className="rounded-lg border border-[#b8c8cf] bg-white p-4 shadow-sm">
                  <p className="font-serif text-sm font-semibold text-[#1a1b1c]">Assignment</p>
                  {isAdmin ? (
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
                      <Field
                        label="Assign to"
                        className="flex-1"
                        hint={staff.length === 0 ? 'Loading active staff…' : undefined}
                      >
                        <Select value={assignee} onValueChange={setAssignee}>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Choose a staff member" />
                          </SelectTrigger>
                          <SelectContent>
                            {staff.map((u) => (
                              <SelectItem key={u.id} value={u.id}>
                                {u.fullName}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </Field>
                      <Button
                        variant="outline"
                        onClick={() => void assignInquiry()}
                        disabled={!assignee || assigning}
                        className="border-[#3681a6] text-[#2b6a8a] hover:bg-[#3681a6]/10"
                      >
                        {assigning && <InlineSpinner className="mr-2" />}
                        Assign
                      </Button>
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-[#6f7578]">
                      Currently assigned to{' '}
                      <span className="font-medium text-[#1a1b1c]">{detail.assignedToName ?? 'nobody'}</span>. Only
                      admins can reassign leads.
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

// ─── Tab B: Test rides ────────────────────────────────────────────────────

interface TestRideFormState {
  status: TestRideStatus;
  cancellationReason: string;
  licenseNo: string;
  feedbackNotes: string;
  ratingInput: string;
}

const EMPTY_TEST_RIDE_FORM: TestRideFormState = {
  status: 'REQUESTED',
  cancellationReason: '',
  licenseNo: '',
  feedbackNotes: '',
  ratingInput: '',
};

function TestRidesTab() {
  // Toolbar — the backend requires start/end instants, so both dates always have defaults.
  const [status, setStatus] = useState<string>('ALL');
  const [from, setFrom] = useState(() => todayIso());
  const [to, setTo] = useState(() => addDaysIso(todayIso(), DEFAULT_RANGE_DAYS));

  // List state (plain array, not paged)
  const [rows, setRows] = useState<TestRideResponse[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Detail sheet state
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<TestRideResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [form, setForm] = useState<TestRideFormState>(EMPTY_TEST_RIDE_FORM);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!from || !to) {
      setRows([]);
      setError('Pick both a start and an end date — the backend requires a date range.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setRows(
        await testRideService.list({
          status: status === 'ALL' ? undefined : status,
          start: dayStartIso(from),
          end: dayEndIso(to),
        }),
      );
    } catch (err) {
      setError(apiMessage(err, 'Could not load test rides — check the connection and try again.'));
    } finally {
      setLoading(false);
    }
  }, [status, from, to]);

  useEffect(() => {
    void load();
  }, [load]);

  const fetchDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    setDetailError(null);
    try {
      setDetail(await testRideService.get(id));
    } catch (err) {
      setDetailError(apiMessage(err, 'Could not load the test ride.'));
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    setDetail(null);
    if (detailId) void fetchDetail(detailId);
  }, [detailId, fetchDetail]);

  // Sync the manage form when a detail arrives.
  useEffect(() => {
    if (!detail) return;
    setForm({
      status: detail.status,
      cancellationReason: detail.cancellationReason ?? '',
      licenseNo: detail.licenseNo ?? '',
      feedbackNotes: detail.feedbackNotes ?? '',
      ratingInput: detail.customerRating != null ? String(detail.customerRating) : '',
    });
  }, [detail]);

  const reload = useCallback(async () => {
    await load();
    if (detailId) await fetchDetail(detailId);
  }, [load, detailId, fetchDetail]);

  // Client-side sort by scheduled time (backend returns an unordered list).
  const sorted = useMemo(
    () => [...(rows ?? [])].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)),
    [rows],
  );

  const cancellationChosen = form.status === 'CANCELLED_BY_CUSTOMER' || form.status === 'CANCELLED_BY_SHOWROOM';

  async function saveTestRide() {
    if (!detail) return;
    if (cancellationChosen && !form.cancellationReason.trim()) {
      toast.error('A cancellation reason is required for cancelled rides.');
      return;
    }
    const rating = form.ratingInput.trim() ? Number(form.ratingInput) : null;
    if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
      toast.error('Customer rating must be a whole number from 1 to 5.');
      return;
    }
    setSaving(true);
    try {
      const body: UpdateTestRideRequest = { status: form.status };
      if (form.licenseNo.trim()) body.licenseNo = form.licenseNo.trim();
      if (form.feedbackNotes.trim()) body.feedbackNotes = form.feedbackNotes.trim();
      if (rating !== null) body.customerRating = rating;
      if (cancellationChosen) body.cancellationReason = form.cancellationReason.trim();
      await testRideService.update(detail.id, body);
      toast.success('Test ride updated.');
      await reload();
    } catch (err) {
      toast.error(apiMessage(err, 'Update failed — please try again.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[220px]" aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="max-h-80">
            <SelectItem value="ALL">All statuses</SelectItem>
            {TEST_RIDE_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {testRideStatusMeta(s).label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-1.5">
          <Input
            type="date"
            aria-label="From date"
            value={from}
            max={to || undefined}
            onChange={(e) => setFrom(e.target.value)}
            className="w-[150px]"
          />
          <span className="text-xs text-[#6f7578]">→</span>
          <Input
            type="date"
            aria-label="To date"
            value={to}
            min={from || undefined}
            onChange={(e) => setTo(e.target.value)}
            className="w-[150px]"
          />
        </div>

        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading} className="ml-auto">
          <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} aria-hidden />
          Refresh
        </Button>
      </div>

      {/* List + states */}
      {error ? (
        <div className="space-y-3">
          <AdminEmpty icon={TriangleAlert} title="Couldn’t load test rides" hint={error} />
          <div className="flex justify-center">
            <Button variant="outline" size="sm" onClick={() => void load()}>Try again</Button>
          </div>
        </div>
      ) : loading ? (
        <TableSkeleton rows={6} />
      ) : sorted.length === 0 ? (
        <AdminEmpty
          icon={Bike}
          title="No test rides in this window"
          hint="Widen the date range or clear the status filter — test-ride requests from the website will appear here."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-[#b8c8cf] bg-white shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="bg-[#eff0f1] hover:bg-[#eff0f1]">
                <TableHead>Customer</TableHead>
                <TableHead>Bike</TableHead>
                <TableHead>Variant</TableHead>
                <TableHead>Scheduled</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Salesperson</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((r) => {
                const meta = testRideStatusMeta(r.status);
                return (
                  <TableRow key={r.id}>
                    <TableCell>
                      <p className="font-medium text-[#1a1b1c]">{r.customerName}</p>
                      <p className="font-mono text-xs text-[#6f7578]">{r.customerPhone}</p>
                    </TableCell>
                    <TableCell className="font-mono text-sm text-[#334650]">{r.motorcycleStockId ?? '—'}</TableCell>
                    <TableCell className="text-sm text-[#334650]">{r.interestedVariantName ?? '—'}</TableCell>
                    <TableCell className="font-mono text-xs text-[#1a1b1c]">{formatDateTime(r.scheduledAt)}</TableCell>
                    <TableCell className="font-mono text-sm text-[#6f7578]">
                      {r.durationMinutes != null ? `${r.durationMinutes} min` : '—'}
                    </TableCell>
                    <TableCell>
                      <MetaBadge label={meta.label} tone={meta.tone} />
                    </TableCell>
                    <TableCell className="text-sm text-[#334650]">{r.salespersonName ?? '—'}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" onClick={() => setDetailId(r.id)}>
                        Open details
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Details sheet */}
      <Sheet open={detailId !== null} onOpenChange={(open) => { if (!open) setDetailId(null); }}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[600px]">
          <SheetHeader className="border-b border-[#b8c8cf] bg-white px-5 pb-4 pt-5">
            <SheetTitle className="font-serif text-xl text-[#1a1b1c]">{detail?.customerName ?? 'Test ride'}</SheetTitle>
            <SheetDescription className="text-sm text-[#6f7578]">
              {detail
                ? `Test ride · scheduled ${formatDateTime(detail.scheduledAt)}`
                : 'Loading test ride…'}
            </SheetDescription>
          </SheetHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[#eff0f1]/40 px-5 py-4">
            {detailError && <ErrorBanner message={detailError} />}
            {detailLoading && !detail && <TableSkeleton rows={6} />}

            {detail && (
              <>
                {/* Customer + facts block */}
                <div className="rounded-lg border border-[#b8c8cf] bg-white p-4 shadow-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`tel:${detail.customerPhone}`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#b8c8cf] bg-white px-2.5 py-1.5 font-mono text-sm text-[#2b6a8a] transition-colors hover:border-[#3681a6]"
                    >
                      <Phone className="h-3.5 w-3.5" aria-hidden />
                      {detail.customerPhone}
                    </a>
                    <a
                      href={whatsappHref(detail.customerPhone)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#46875c]/30 bg-[#46875c]/10 px-2.5 py-1.5 text-sm font-medium text-[#356b47] transition-colors hover:border-[#46875c]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden />
                      WhatsApp
                    </a>
                  </div>

                  <div className="mt-3">
                    <MetaRow label="Status">
                      <MetaBadge
                        label={testRideStatusMeta(detail.status).label}
                        tone={testRideStatusMeta(detail.status).tone}
                      />
                    </MetaRow>
                    <MetaRow label="Bike">
                      {detail.motorcycleStockId ? (
                        <span className="font-mono text-xs">{detail.motorcycleStockId}</span>
                      ) : (
                        '—'
                      )}
                    </MetaRow>
                    <MetaRow label="Variant">{detail.interestedVariantName ?? '—'}</MetaRow>
                    <MetaRow label="Scheduled">
                      <span className="font-mono text-xs">{formatDateTime(detail.scheduledAt)}</span>
                    </MetaRow>
                    <MetaRow label="Duration">
                      {detail.durationMinutes != null ? `${detail.durationMinutes} min` : '—'}
                    </MetaRow>
                    <MetaRow label="Salesperson">{detail.salespersonName ?? '—'}</MetaRow>
                    <MetaRow label="License no.">
                      {detail.licenseNo ? <span className="font-mono text-xs">{detail.licenseNo}</span> : '—'}
                    </MetaRow>
                    <MetaRow label="Requested">
                      <span className="font-mono text-xs">{formatDateTime(detail.createdAt)}</span>
                    </MetaRow>
                    {detail.completedAt && (
                      <MetaRow label="Completed">
                        <span className="font-mono text-xs">{formatDateTime(detail.completedAt)}</span>
                      </MetaRow>
                    )}
                    {detail.cancelledAt && (
                      <MetaRow label="Cancelled">
                        <span className="font-mono text-xs text-[#92453e]">{formatDateTime(detail.cancelledAt)}</span>
                      </MetaRow>
                    )}
                  </div>

                  {detail.customerRating != null && (
                    <p className="mt-3 font-mono text-sm text-[#a18347]" aria-label={`Customer rating ${detail.customerRating} of 5`}>
                      {'★'.repeat(Math.max(0, Math.min(5, detail.customerRating)))}
                      {'☆'.repeat(Math.max(0, 5 - Math.min(5, detail.customerRating)))}
                      <span className="ml-2 text-xs text-[#6f7578]">{detail.customerRating}/5 customer rating</span>
                    </p>
                  )}

                  {detail.cancellationReason && (
                    <blockquote className="mt-3 border-l-2 border-[#92453e] bg-[#92453e]/5 px-3 py-2 text-sm leading-relaxed text-[#7a3932]">
                      {detail.cancellationReason}
                    </blockquote>
                  )}

                  {detail.feedbackNotes && (
                    <blockquote className="mt-3 border-l-2 border-[#46875c] bg-[#46875c]/5 px-3 py-2 text-sm leading-relaxed text-[#1a1b1c]">
                      {detail.feedbackNotes}
                    </blockquote>
                  )}
                </div>

                {/* Manage form */}
                <div className="rounded-lg border border-[#b8c8cf] bg-white p-4 shadow-sm">
                  <p className="font-serif text-sm font-semibold text-[#1a1b1c]">Manage</p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <Field label="Status">
                      <Select
                        value={form.status}
                        onValueChange={(v) => setForm((f) => ({ ...f, status: v as TestRideStatus }))}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="max-h-80">
                          {TEST_RIDE_STATUSES.map((s) => (
                            <SelectItem key={s} value={s}>
                              {testRideStatusMeta(s).label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="License no.">
                      <Input
                        value={form.licenseNo}
                        onChange={(e) => setForm((f) => ({ ...f, licenseNo: e.target.value }))}
                        placeholder="03-01-XXXXXXXXX"
                      />
                    </Field>
                  </div>

                  {cancellationChosen && (
                    <Field label="Cancellation reason" required className="mt-3">
                      <Textarea
                        rows={2}
                        value={form.cancellationReason}
                        onChange={(e) => setForm((f) => ({ ...f, cancellationReason: e.target.value }))}
                        placeholder="Required — why is this ride being cancelled?"
                      />
                    </Field>
                  )}

                  <Field label="Customer rating" hint="1–5, left empty when not rated yet" className="mt-3">
                    <Input
                      type="number"
                      min={1}
                      max={5}
                      step={1}
                      value={form.ratingInput}
                      onChange={(e) => setForm((f) => ({ ...f, ratingInput: e.target.value }))}
                      className="w-24 font-mono"
                      placeholder="—"
                    />
                  </Field>

                  <Field label="Feedback notes" className="mt-3">
                    <Textarea
                      rows={3}
                      value={form.feedbackNotes}
                      onChange={(e) => setForm((f) => ({ ...f, feedbackNotes: e.target.value }))}
                      placeholder="Impressions from the ride — handling, comfort, objections…"
                    />
                  </Field>

                  <Button
                    onClick={() => void saveTestRide()}
                    disabled={saving}
                    className="mt-3 bg-[#3681a6] text-white hover:bg-[#2b6a8a]"
                  >
                    {saving && <InlineSpinner className="mr-2" />}
                    Save changes
                  </Button>
                </div>
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

// ─── Module root ──────────────────────────────────────────────────────────

export function CrmModule() {
  return (
    <div className="space-y-6">
      <AdminSection
        title="Leads & CRM"
        description="Website, WhatsApp and walk-in inquiries with their test-ride bookings"
      >
        <Tabs defaultValue="inquiries">
          <TabsList className="rounded-lg border border-[#b8c8cf] bg-white p-1 shadow-sm">
            <TabsTrigger value="inquiries" className="gap-2">
              <ClipboardList className="h-4 w-4" aria-hidden />
              Inquiries
            </TabsTrigger>
            <TabsTrigger value="test-rides" className="gap-2">
              <Bike className="h-4 w-4" aria-hidden />
              Test rides
            </TabsTrigger>
          </TabsList>
          <TabsContent value="inquiries" className="mt-4">
            <InquiriesTab />
          </TabsContent>
          <TabsContent value="test-rides" className="mt-4">
            <TestRidesTab />
          </TabsContent>
        </Tabs>
      </AdminSection>
    </div>
  );
}

export default CrmModule;
