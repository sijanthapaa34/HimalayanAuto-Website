'use client';

// Dashboard overview: stats, pending publication queue, recent inquiries,
// recent audit activity and reorder suggestions. RBAC-aware actions.

import { useCallback, useEffect, useState } from 'react';
import {
  Bike,
  CalendarClock,
  Globe,
  Inbox,
  PackageCheck,
  ScrollText,
  Send,
  TriangleAlert,
} from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '@/components/providers/AppProvider';
import { SafeImage } from '@/components/SafeImage';
import {
  InquiryStatusBadge,
  InquiryTypeBadge,
  PublishStatusBadge,
  StockStatusBadge,
} from '@/components/status-badges';
import { Button } from '@/components/ui/button';
import { apiGet, apiSend } from '@/lib/client-api';
import { formatDateTime, formatNpr } from '@/lib/format';
import { ROLE_LABELS, can } from '@/lib/rbac';
import type { DashboardStats } from '@/lib/types';
import { AdminEmpty, AdminSection, InlineSpinner, StatCard, TableSkeleton } from './shared';

export function Overview() {
  const { staff, setDashboardTab } = useApp();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);

  const canPublish = can(staff?.role ?? '', 'motorcycles.publish');

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setStats(await apiGet<DashboardStats>('/api/admin/dashboard'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load dashboard data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchStats();
  }, [fetchStats]);

  async function handlePublish(id: string) {
    setPublishingId(id);
    try {
      await apiSend(`/api/admin/motorcycles/${id}/publish`, 'POST', { action: 'PUBLISH' });
      toast.success('Published to the website');
      await fetchStats();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not publish this motorcycle');
    } finally {
      setPublishingId(null);
    }
  }

  if (loading && !stats) return <TableSkeleton rows={6} />;

  if (error && !stats) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-line bg-white/60 px-6 py-12 text-center">
        <TriangleAlert className="h-8 w-8 text-bad" aria-hidden />
        <p className="font-medium text-ink">Could not load the dashboard</p>
        <p className="max-w-sm text-sm text-[#6f7578]">{error}</p>
        <Button variant="outline" size="sm" onClick={() => void fetchStats()}>
          Retry
        </Button>
      </div>
    );
  }

  if (!stats) return null;

  return (
    <div className="space-y-6">
      {/* ── Stat row ─────────────────────────────────────────────────── */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Motorcycles"
          value={stats.motorcycles.published}
          sub={`${stats.motorcycles.available} available · ${stats.motorcycles.reserved} reserved · ${stats.motorcycles.sold} sold`}
          icon={Bike}
        />
        <StatCard
          label="Today's inquiries"
          value={stats.inquiries.today}
          sub={`${stats.inquiries.new} new · ${stats.inquiries.total} total`}
          icon={Inbox}
          tone="accent"
          onClick={() => setDashboardTab('inquiries')}
        />
        <StatCard
          label="Upcoming test rides"
          value={stats.testRides.upcoming}
          sub={`${stats.testRides.unscheduledNew} new unbooked`}
          icon={CalendarClock}
          onClick={() => setDashboardTab('inquiries')}
        />
        <StatCard
          label="Low stock alerts"
          value={stats.products.lowStock}
          sub={`${stats.products.outOfStock} out of stock`}
          icon={TriangleAlert}
          tone="warn"
          onClick={() => setDashboardTab('products')}
        />
        <StatCard
          label="Published listings"
          value={stats.motorcycles.published + stats.products.published}
          sub="live on the public website"
          icon={Globe}
          tone="ok"
        />
      </div>

      {/* ── Pending publication queue ────────────────────────────────── */}
      <AdminSection
        title="Awaiting publication"
        description="Create → review → publish. Published items appear on the website instantly."
      >
        {stats.pendingPublish.length === 0 ? (
          <AdminEmpty
            icon={Send}
            title="Nothing waiting — everything is published"
            hint="Draft and unpublished motorcycles appear here for a one-click release."
          />
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-white">
            {stats.pendingPublish.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                <SafeImage
                  src={m.images[0]}
                  alt={m.name}
                  className="h-11 w-16 shrink-0 rounded border border-line object-cover"
                />
                <div className="min-w-0 flex-1 basis-40">
                  <p className="truncate text-sm font-medium text-ink">{m.name}</p>
                  <p className="truncate text-xs text-[#6f7578]">
                    {m.category} · {m.year}
                  </p>
                </div>
                <span className="font-mono text-sm text-ink">{formatNpr(m.priceNpr)}</span>
                <span className="hidden items-center gap-2 sm:flex">
                  <span className="whitespace-nowrap font-mono text-xs text-[#6f7578]">
                    {m.unitsInStock} units
                  </span>
                  <StockStatusBadge status={m.stockStatus} />
                </span>
                <PublishStatusBadge status={m.publishStatus} />
                <span className="flex items-center gap-2 sm:ml-auto">
                  {canPublish && (
                    <Button
                      size="sm"
                      className="bg-accent-brand text-white hover:bg-accent-deep"
                      disabled={publishingId === m.id}
                      onClick={() => void handlePublish(m.id)}
                    >
                      {publishingId === m.id && <InlineSpinner />}
                      Publish
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => setDashboardTab('motorcycles')}>
                    Manage
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </AdminSection>

      {/* ── Recent inquiries + recent activity ───────────────────────── */}
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <AdminSection title="Recent inquiries">
          {stats.recentInquiries.length === 0 ? (
            <AdminEmpty icon={Inbox} title="No inquiries yet" />
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-white">
              {stats.recentInquiries.map((i) => (
                <li key={i.id}>
                  <button
                    type="button"
                    onClick={() => setDashboardTab('inquiries')}
                    className="flex w-full items-center gap-2 px-4 py-2.5 text-left transition-colors hover:bg-mist/60"
                  >
                    <InquiryTypeBadge type={i.type} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">{i.name}</span>
                      <span className="block truncate font-mono text-xs text-[#6f7578]">
                        {i.phone}
                      </span>
                    </span>
                    <span className="hidden max-w-36 truncate text-xs text-[#6f7578] md:block">
                      {i.refLabel ?? '—'}
                    </span>
                    <InquiryStatusBadge status={i.status} />
                    <span className="hidden whitespace-nowrap text-xs text-[#6f7578] xl:block">
                      {formatDateTime(i.createdAt)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </AdminSection>

        <AdminSection title="Recent activity">
          {stats.recentAudit.length === 0 ? (
            <AdminEmpty icon={ScrollText} title="No activity yet" />
          ) : (
            <div className="overflow-hidden rounded-lg border border-line bg-white">
              <ul className="divide-y divide-line">
                {stats.recentAudit.map((a) => (
                  <li key={a.id} className="flex items-center gap-2 px-4 py-2.5">
                    <span className="shrink-0 rounded bg-mist px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#334650]">
                      {a.action}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm text-ink">{a.entityLabel}</span>
                    <span className="hidden whitespace-nowrap text-xs text-[#6f7578] md:block">
                      {a.staffName} · {ROLE_LABELS[a.staffRole] ?? a.staffRole}
                    </span>
                    <span className="whitespace-nowrap text-xs text-[#6f7578]">
                      {formatDateTime(a.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => setDashboardTab('audit')}
                className="block w-full border-t border-line px-4 py-2.5 text-left text-sm text-accent-brand transition-colors hover:bg-mist/60"
              >
                View audit log →
              </button>
            </div>
          )}
        </AdminSection>
      </div>

      {/* ── Reorder suggestions ──────────────────────────────────────── */}
      <AdminSection
        title="Reorder suggestions"
        description="Stock at or below minimum — review and receive goods."
      >
        {stats.lowStockProducts.length === 0 ? (
          <AdminEmpty
            icon={PackageCheck}
            title="No reorder needed"
            hint="Products at or below their minimum stock level will show up here."
          />
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-white">
            {stats.lowStockProducts.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                <div className="min-w-0 flex-1 basis-40">
                  <p className="truncate text-sm font-medium text-ink">{p.name}</p>
                  <p className="truncate font-mono text-xs text-[#6f7578]">{p.sku}</p>
                </div>
                <p className="font-mono text-sm text-bad">
                  {p.qtyOnHand} / min {p.minStock}
                </p>
                <Button variant="outline" size="sm" onClick={() => setDashboardTab('products')}>
                  Receive stock
                </Button>
              </li>
            ))}
          </ul>
        )}
      </AdminSection>
    </div>
  );
}
