'use client';

// Dashboard › Inquiries — website inquiries & test-ride bookings inbox with a
// detail sheet for calling customers back and managing assignment/status.

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bike,
  CalendarClock,
  ChevronRight,
  Eye,
  Inbox,
  Mail,
  MessageCircle,
  Package,
  Phone,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';

import {
  AdminEmpty,
  Field,
  InlineSpinner,
  TableSkeleton,
} from '@/components/dashboard/shared';
import { InquiryStatusBadge, InquiryTypeBadge } from '@/components/status-badges';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useApp } from '@/components/providers/AppProvider';
import { apiGet, apiSend } from '@/lib/client-api';
import { formatDate, formatDateTime } from '@/lib/format';
import { INQUIRY_STATUSES, INQUIRY_STATUS_LABELS } from '@/lib/public-status';
import { can } from '@/lib/rbac';
import type { AdminInquiry } from '@/lib/types';

// ─── Local constants & helpers ─────────────────────────────────────────

const UNASSIGNED = '__unassigned__';

/** Type-tab values per contract; 'OTHER' also matches legacy 'GENERAL' rows. */
const TYPE_TABS = [
  { value: '', label: 'All' },
  { value: 'TEST_RIDE', label: 'Test rides' },
  { value: 'MOTORCYCLE', label: 'Motorcycles' },
  { value: 'ACCESSORY', label: 'Accessories' },
  { value: 'PART', label: 'Parts' },
  { value: 'OTHER', label: 'General' },
  { value: 'CALLBACK', label: 'Callback' },
] as const;

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong';
}

function waDigits(phone: string): string {
  return phone.replace(/[^0-9]/g, '');
}

// ─── Component ─────────────────────────────────────────────────────────

export function InquiriesManager() {
  const { staff, navigate } = useApp();
  const manage = can(staff?.role ?? '', 'inquiries.manage');

  const [rows, setRows] = useState<AdminInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [typeTab, setTypeTab] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [q, setQ] = useState('');

  const [selected, setSelected] = useState<AdminInquiry | null>(null);
  const [status, setStatus] = useState('NEW');
  const [assignedTo, setAssignedTo] = useState(UNASSIGNED);
  const [noteDraft, setNoteDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [staffOptions, setStaffOptions] = useState<string[]>([]);

  const load = useCallback(async (): Promise<AdminInquiry[] | null> => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<{ inquiries: AdminInquiry[] }>('/api/admin/inquiries');
      setRows(res.inquiries ?? []);
      return res.inquiries ?? [];
    } catch (err) {
      setError(errMsg(err));
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const refetch = useCallback(() => load(), [load]);

  // Staff names for the "assigned to" picker. 403 → no options, 'Unassigned' only.
  useEffect(() => {
    if (!manage) return;
    let cancelled = false;
    apiGet<{ staff: { name: string }[] }>('/api/admin/staff?names=1')
      .then((res) => {
        if (!cancelled) setStaffOptions((res.staff ?? []).map((s) => s.name));
      })
      .catch(() => {
        if (!cancelled) setStaffOptions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [manage]);

  // Sync the detail-sheet form with the selected inquiry.
  useEffect(() => {
    if (selected) {
      setStatus(selected.status);
      setAssignedTo(selected.assignedTo ?? UNASSIGNED);
      setNoteDraft('');
    }
  }, [selected]);

  const filtered = useMemo(
    () =>
      rows.filter((i) => {
        if (typeTab === 'OTHER') {
          if (i.type !== 'OTHER' && i.type !== 'GENERAL') return false;
        } else if (typeTab !== '' && i.type !== typeTab) {
          return false;
        }
        if (statusFilter !== 'ALL' && i.status !== statusFilter) return false;
        const needle = q.trim().toLowerCase();
        if (
          needle &&
          !i.name.toLowerCase().includes(needle) &&
          !i.phone.toLowerCase().includes(needle) &&
          !i.message.toLowerCase().includes(needle)
        )
          return false;
        return true;
      }),
    [rows, typeTab, statusFilter, q],
  );

  // ── Mutations ──

  async function handleSaveInquiry() {
    if (!selected) return;
    setSaving(true);
    try {
      await apiSend(`/api/admin/inquiries/${selected.id}`, 'PUT', {
        status,
        assignedTo: assignedTo === UNASSIGNED ? null : assignedTo,
        appendNote: noteDraft.trim() || undefined,
      });
      toast.success('Inquiry updated');
      const fresh = await refetch();
      const updated = (fresh ?? []).find((i) => i.id === selected.id) ?? null;
      setSelected(updated); // refreshes sheet data, or closes when filtered out
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  }

  // ── Render ──

  return (
    <div className="space-y-4">
      {staff?.role === 'SALESPERSON' && (
        <div className="rounded-lg border border-line bg-mist p-3 text-sm text-[#334650]">
          Showing inquiries assigned to you.
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={typeTab} onValueChange={setTypeTab}>
          <TabsList>
            {TYPE_TABS.map((t) => (
              <TabsTrigger key={t.value} value={t.value}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36" aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All statuses</SelectItem>
            {INQUIRY_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {INQUIRY_STATUS_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="relative md:ml-auto">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a9095]" aria-hidden />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, phone or message"
            aria-label="Search inquiries"
            className="w-56 pl-8"
          />
        </div>
      </div>

      {loading && <TableSkeleton rows={6} />}

      {!loading && error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-bad/30 bg-bad/5 p-3 text-sm text-bad">
          <span>{error}</span>
          <Button variant="outline" size="sm" className="min-h-9" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      )}

      {!loading && !error && rows.length === 0 && (
        <AdminEmpty
          icon={Inbox}
          title="No inquiries"
          hint="Website inquiries and test-ride bookings land here automatically."
        />
      )}

      {!loading && !error && rows.length > 0 && (
        <div className="space-y-2">
          {filtered.map((inq) => (
            <button
              key={inq.id}
              type="button"
              onClick={() => setSelected(inq)}
              className="flex w-full flex-wrap items-center gap-3 rounded-lg border border-line bg-white p-3 text-left transition hover:bg-mist/60"
            >
              <InquiryTypeBadge type={inq.type} />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-ink">{inq.name}</span>
                <span className="block font-mono text-xs text-[#6f7578]">{inq.phone}</span>
              </span>
              {inq.refLabel && (
                <span className="hidden min-w-0 flex-1 items-center gap-1.5 text-sm text-[#6f7578] sm:flex">
                  {inq.refType === 'MOTORCYCLE' ? (
                    <Bike className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  ) : (
                    <Package className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  )}
                  <span className="truncate">{inq.refLabel}</span>
                </span>
              )}
              <InquiryStatusBadge status={inq.status} />
              <span className="ml-auto flex shrink-0 items-center gap-1.5 text-xs text-[#6f7578]">
                {formatDateTime(inq.createdAt)}
                <ChevronRight className="h-4 w-4" aria-hidden />
              </span>
            </button>
          ))}
          {filtered.length === 0 && (
            <p className="rounded-lg border border-dashed border-line bg-white/60 px-6 py-8 text-center text-sm text-[#6f7578]">
              No inquiries match the current filters.
            </p>
          )}
        </div>
      )}

      {/* Detail sheet */}
      <Sheet
        open={selected !== null}
        onOpenChange={(o) => {
          if (!o) setSelected(null);
        }}
      >
        <SheetContent className="w-full overflow-y-auto scroll-area sm:max-w-md">
          <SheetHeader>
            <SheetTitle className="flex flex-wrap items-center gap-2 pr-6">
              {selected && (
                <>
                  <InquiryTypeBadge type={selected.type} />
                  <InquiryStatusBadge status={selected.status} />
                </>
              )}
            </SheetTitle>
            <SheetDescription>{selected ? formatDateTime(selected.createdAt) : ''}</SheetDescription>
          </SheetHeader>

          {selected && (
            <div className="space-y-4 px-4 pb-6">
              {/* Customer */}
              <div className="space-y-2 rounded-lg border border-line bg-white p-3">
                <p className="font-medium text-ink">{selected.name}</p>
                {selected.email && <p className="text-sm text-[#6f7578]">{selected.email}</p>}
                <p className="font-mono text-xs text-[#6f7578]">{selected.phone}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button asChild variant="outline" size="sm" className="min-h-9">
                    <a href={`tel:${selected.phone}`}>
                      <Phone className="h-4 w-4" /> Call
                    </a>
                  </Button>
                  <Button asChild variant="outline" size="sm" className="min-h-9">
                    <a
                      href={`https://wa.me/${waDigits(selected.phone)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <MessageCircle className="h-4 w-4" /> WhatsApp
                    </a>
                  </Button>
                  {selected.email && (
                    <Button asChild variant="outline" size="sm" className="min-h-9">
                      <a href={`mailto:${selected.email}`}>
                        <Mail className="h-4 w-4" /> Email
                      </a>
                    </Button>
                  )}
                </div>
              </div>

              {/* Test-ride slot */}
              {selected.type === 'TEST_RIDE' && selected.preferredDate && (
                <div className="flex items-center gap-3 rounded-lg border border-accent-brand/40 bg-accent-brand/5 p-3">
                  <CalendarClock className="h-5 w-5 shrink-0 text-accent-brand" aria-hidden />
                  <div>
                    <p className="font-mono text-sm font-semibold text-ink">
                      {formatDate(selected.preferredDate)}
                    </p>
                    <p className="text-xs text-[#6f7578]">Preferred date — confirm the slot by phone</p>
                  </div>
                </div>
              )}

              {/* Referenced item */}
              {selected.refSlug && selected.refLabel && (
                <div className="rounded-lg border border-line bg-white p-3">
                  <p className="text-sm font-medium text-ink">{selected.refLabel}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2 min-h-9"
                    onClick={() => {
                      navigate(
                        selected.refType === 'MOTORCYCLE'
                          ? { page: 'motorcycle-detail', slug: selected.refSlug ?? undefined }
                          : { page: 'product-detail', slug: selected.refSlug ?? undefined },
                      );
                      setSelected(null);
                    }}
                  >
                    <Eye className="h-4 w-4" /> View on website
                  </Button>
                </div>
              )}

              {/* Message */}
              <blockquote className="border-l-2 border-line pl-3 text-sm italic text-[#334650]">
                {selected.message}
              </blockquote>

              {/* Manage */}
              {manage && (
                <div className="space-y-3 rounded-lg border border-line bg-white p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#6f7578]">Manage</p>
                  <Field label="Status">
                    <Select value={status} onValueChange={setStatus}>
                      <SelectTrigger aria-label="Inquiry status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {INQUIRY_STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {INQUIRY_STATUS_LABELS[s]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Assigned to">
                    <Select value={assignedTo} onValueChange={setAssignedTo}>
                      <SelectTrigger aria-label="Assigned staff">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={UNASSIGNED}>Unassigned</SelectItem>
                        {staffOptions.map((n) => (
                          <SelectItem key={n} value={n}>
                            {n}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Follow-up note">
                    <Textarea
                      rows={2}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="e.g. Called customer, shared EMI details…"
                    />
                  </Field>
                  <Button
                    className="min-h-11 w-full bg-accent-brand text-white hover:bg-accent-deep"
                    onClick={() => void handleSaveInquiry()}
                    disabled={saving}
                  >
                    {saving && <InlineSpinner />} Save
                  </Button>
                </div>
              )}

              {/* Internal notes */}
              {selected.internalNotes && (
                <div>
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#6f7578]">
                    Internal notes
                  </p>
                  <div className="rounded-lg bg-mist p-3 font-mono text-xs whitespace-pre-wrap text-[#334650]">
                    {selected.internalNotes}
                  </div>
                </div>
              )}

              {/* Activity timeline */}
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6f7578]">
                  Activity
                </p>
                <div className="space-y-3">
                  {[...(selected.history ?? [])].reverse().map((h, idx) => (
                    <div key={idx} className="flex gap-2.5">
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent-brand" aria-hidden />
                      <div className="min-w-0">
                        <p className="text-sm text-ink">{h.action}</p>
                        <p className="text-xs text-[#6f7578]">
                          {h.by ?? 'System'} · {formatDateTime(h.at)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
