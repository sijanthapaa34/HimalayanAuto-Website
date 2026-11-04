'use client';

// Read-only audit trail with action / entity type filters (client-side).

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollText, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { apiGet } from '@/lib/client-api';
import { formatDateTime } from '@/lib/format';
import { ROLE_LABELS } from '@/lib/rbac';
import type { AuditEntry } from '@/lib/types';
import { AdminEmpty, TableSkeleton } from './shared';

const ACTION_FILTERS = [
  'PUBLISH',
  'UNPUBLISH',
  'ARCHIVE',
  'CREATE',
  'UPDATE',
  'DELETE',
  'STOCK_ADJUST',
  'INQUIRY_UPDATE',
  'CONTENT_UPDATE',
  'LOGIN',
  'STAFF_CREATE',
] as const;

const ENTITY_FILTERS = ['Motorcycle', 'Product', 'Inquiry', 'SiteContent', 'Staff'] as const;

const HEAD = 'text-xs uppercase tracking-wide text-[#6f7578]';

export function AuditLogView() {
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionFilter, setActionFilter] = useState('ALL');
  const [entityFilter, setEntityFilter] = useState('ALL');

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<{ entries: AuditEntry[] }>('/api/admin/audit-logs?limit=200');
      setEntries(res.entries ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the audit log');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchEntries();
  }, [fetchEntries]);

  const filtered = useMemo(() => {
    if (!entries) return [];
    return entries.filter(
      (e) =>
        (actionFilter === 'ALL' || e.action === actionFilter) &&
        (entityFilter === 'ALL' || e.entityType === entityFilter),
    );
  }, [entries, actionFilter, entityFilter]);

  if (loading && !entries) return <TableSkeleton rows={8} />;

  if (error && !entries) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-line bg-white/60 px-6 py-12 text-center">
        <TriangleAlert className="h-8 w-8 text-bad" aria-hidden />
        <p className="font-medium text-ink">Could not load the audit log</p>
        <p className="max-w-sm text-sm text-[#6f7578]">{error}</p>
        <Button variant="outline" size="sm" onClick={() => void fetchEntries()}>
          Retry
        </Button>
      </div>
    );
  }

  const empty =
    (entries?.length ?? 0) === 0
      ? 'No activity recorded yet'
      : 'No entries match these filters';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={actionFilter} onValueChange={setActionFilter}>
          <SelectTrigger className="w-44" aria-label="Filter by action">
            <SelectValue placeholder="All actions" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All actions</SelectItem>
            {ACTION_FILTERS.map((a) => (
              <SelectItem key={a} value={a}>
                {a}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={entityFilter} onValueChange={setEntityFilter}>
          <SelectTrigger className="w-40" aria-label="Filter by entity type">
            <SelectValue placeholder="All entities" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All entities</SelectItem>
            {ENTITY_FILTERS.map((t) => (
              <SelectItem key={t} value={t}>
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="ml-auto font-mono text-xs text-[#6f7578]" aria-live="polite">
          {filtered.length} / {entries?.length ?? 0}
        </p>
      </div>

      {filtered.length === 0 ? (
        <AdminEmpty
          icon={ScrollText}
          title={empty}
          hint="Every publish, edit, stock and staff action is recorded here."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-white">
          <Table>
            <TableHeader>
              <TableRow className="bg-mist/60 hover:bg-mist/60">
                <TableHead className={HEAD}>Time</TableHead>
                <TableHead className={HEAD}>Staff</TableHead>
                <TableHead className={HEAD}>Action</TableHead>
                <TableHead className={HEAD}>Entity</TableHead>
                <TableHead className={HEAD}>Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((e) => (
                <TableRow key={e.id} className="h-12 hover:bg-mist/60">
                  <TableCell className="whitespace-nowrap text-xs text-[#6f7578]">
                    {formatDateTime(e.createdAt)}
                  </TableCell>
                  <TableCell>
                    <p className="text-sm font-medium text-ink">{e.staffName}</p>
                    <p className="text-xs text-[#6f7578]">{ROLE_LABELS[e.staffRole] ?? e.staffRole}</p>
                  </TableCell>
                  <TableCell>
                    <span className="rounded bg-mist px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#334650]">
                      {e.action}
                    </span>
                  </TableCell>
                  <TableCell>
                    <p className="text-xs text-[#6f7578]">{e.entityType}</p>
                    <p className="text-sm font-medium text-ink">{e.entityLabel}</p>
                  </TableCell>
                  <TableCell className="max-w-sm truncate text-sm text-[#6f7578]">
                    {e.details}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
