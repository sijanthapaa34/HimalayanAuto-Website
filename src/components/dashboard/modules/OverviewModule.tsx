'use client';

// Overview module — showroom KPIs, fleet & workshop pulse, revenue/service
// charts and activity feeds. Everything is powered by GET /api/dashboard via
// dashboardService.get(); no values are recomputed from raw lists.

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowLeftRight,
  Banknote,
  Bike,
  Boxes,
  CalendarDays,
  HandCoins,
  PackageOpen,
  Receipt,
  RefreshCw,
  ShoppingBag,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { ApiError } from '@/lib/backend/client';
import { computedPaymentMeta, humanize, jobStatusMeta } from '@/lib/backend/labels';
import { dashboardService } from '@/lib/backend/services';
import type { DashboardPayload } from '@/lib/backend/types';
import { formatDate, formatNpr } from '@/lib/format';
import { useApp } from '@/components/providers/AppProvider';
import { AdminEmpty, MetaBadge, StatCard, TableSkeleton } from '../shared';

const CATEGORY_LABELS: Record<string, string> = {
  MOTORCYCLE: 'Motorcycles',
  PARTS: 'Parts',
  ACCESSORIES: 'Accessories',
  MIXED: 'Mixed',
};

/** Movement badge tone (backend emits RECEIVE as "PURCHASE_IN"). */
const MOVEMENT_TONES: Record<string, string> = {
  PURCHASE_IN: 'ok',
  RECEIVE: 'ok',
  ISSUE: 'warn',
  SALE: 'warn',
  DAMAGE: 'bad',
  ADJUST: 'info',
};

const TOOLTIP_STYLE = {
  borderRadius: 8,
  border: '1px solid #b8c8cf',
  background: '#ffffff',
  fontSize: 12,
} as const;

const CHIP_TONES: Record<string, string> = {
  neutral: 'border-black/10 bg-black/5 text-[#4b5257]',
  warn: 'border-[#a18347]/25 bg-[#a18347]/10 text-[#7d6436]',
  accent: 'border-[#3681a6]/25 bg-[#3681a6]/10 text-[#2b6a8a]',
  ok: 'border-[#46875c]/25 bg-[#46875c]/10 text-[#356b47]',
  bad: 'border-[#92453e]/25 bg-[#92453e]/10 text-[#7a3932]',
};

/** "2026-01" → "Jan 26" */
function monthLabel(month: string): string {
  const d = new Date(`${month.slice(0, 7)}-01T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return month;
  return d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' });
}

/** Compact axis ticks: 12,50,000 → "12.5L". */
function compact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1e7) return `${(n / 1e7).toFixed(1)}Cr`;
  if (abs >= 1e5) return `${(n / 1e5).toFixed(1)}L`;
  if (abs >= 1e3) return `${(n / 1e3).toFixed(0)}K`;
  return `${n}`;
}

/** Signed quantity with a real minus sign: +3 / −2 / 0. */
function signed(n: number): string {
  if (n > 0) return `+${n}`;
  if (n < 0) return `−${Math.abs(n)}`;
  return '0';
}

const nprTooltip = (value: number | string | Array<number | string>): string => formatNpr(Number(value));

// ─── Small local building blocks ──────────────────────────────────────────

function Panel({
  title,
  icon: Icon,
  description,
  children,
}: {
  title: string;
  icon: typeof Banknote;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 font-serif text-base font-semibold text-[#1a1b1c]">
          <Icon className="h-4 w-4 text-[#3681a6]" aria-hidden />
          {title}
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="pt-0">{children}</CardContent>
    </Card>
  );
}

function MiniRow({ label, value, valueClass }: { label: string; value: ReactNode; valueClass?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-sm text-[#6f7578]">{label}</span>
      <span className={cn('font-mono text-sm font-semibold text-[#1a1b1c]', valueClass)}>{value}</span>
    </div>
  );
}

function CountChip({ label, count, tone }: { label: string; count: number; tone: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
        CHIP_TONES[tone] ?? CHIP_TONES.neutral,
      )}
    >
      {label}
      <span className="font-mono font-semibold">{count}</span>
    </span>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading overview">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-[92px] rounded-lg" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-[200px] rounded-lg" />
        <Skeleton className="h-[200px] rounded-lg" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-[300px] rounded-lg" />
        <Skeleton className="h-[300px] rounded-lg" />
      </div>
      <TableSkeleton rows={4} />
    </div>
  );
}

function OverviewError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Card className="border-[#92453e]/30 bg-[#92453e]/5">
      <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#92453e]" aria-hidden />
          <div>
            <p className="font-medium text-[#1a1b1c]">Could not load the overview</p>
            <p className="text-sm text-[#6f7578]">{message}</p>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={onRetry}
          className="min-h-11 border-[#b8c8cf] bg-white text-[#334650] hover:bg-[#eff0f1]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden /> Retry
        </Button>
      </CardContent>
    </Card>
  );
}

// ─── Module ───────────────────────────────────────────────────────────────

export function OverviewModule() {
  const { user } = useApp();
  const isSales = Boolean(user?.roles?.includes('SALES'));

  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await dashboardService.get());
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not reach the showroom server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <OverviewSkeleton />;
  if (error) return <OverviewError message={error} onRetry={() => void load()} />;
  if (!data) {
    return <AdminEmpty icon={RefreshCw} title="No overview data" hint="The dashboard service returned an empty response. Press retry or check back soon." />;
  }

  const fleet = data.motorcycles;
  const jobs = data.jobCards;
  const maxCategoryTotal = Math.max(...data.salesByCategory30d.map((r) => r.total), 1);
  const salesChart = data.monthlySales.map((m) => ({ label: monthLabel(m.month), total: m.total }));
  const serviceChart = data.serviceJobsMonthly.map((m) => ({ label: monthLabel(m.month), count: m.count }));

  return (
    <div className="space-y-6">
      {/* 1 — headline KPIs */}
      <div className={cn('grid grid-cols-2 gap-4 md:grid-cols-3', isSales ? 'xl:grid-cols-6' : 'xl:grid-cols-5')}>
        <StatCard label="Sales today" value={formatNpr(data.salesToday)} icon={Banknote} />
        <StatCard label="Sales this month" value={formatNpr(data.salesMonth)} icon={CalendarDays} />
        <StatCard label="Motorcycles available" value={data.motorcyclesAvailable.toLocaleString('en-IN')} icon={Bike} />
        <StatCard label="Pending payments" value={formatNpr(data.pendingPayments)} icon={HandCoins} tone="warn" />
        <StatCard label="Open job cards" value={jobs.open} icon={Wrench} tone="accent" />
        {isSales && (
          <StatCard
            label="My sales today"
            value={data.mySalesToday.count}
            sub={formatNpr(data.mySalesToday.total)}
            icon={UserCheck}
            tone="ok"
          />
        )}
      </div>

      {/* 2 — fleet & workshop mini-panels */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Motorcycle fleet" icon={Bike} description="Unit lifecycle across the showroom">
          <div className="divide-y divide-black/5">
            <MiniRow label="In stock" value={fleet.inStock} />
            <MiniRow label="Reserved" value={fleet.reserved} />
            <MiniRow label="Sold" value={fleet.sold} />
            <MiniRow label="In transit" value={fleet.inTransit} />
            <MiniRow label="Total units" value={fleet.total} valueClass="text-[#2b6a8a]" />
          </div>
        </Panel>

        <Panel title="Workshop" icon={Wrench} description="Job cards by stage, today">
          <div className="flex flex-wrap gap-2">
            <CountChip label="Today" count={jobs.today} tone="neutral" />
            <CountChip label="Pending" count={jobs.pending} tone="warn" />
            <CountChip label="In progress" count={jobs.inProgress} tone="accent" />
            <CountChip label="Ready" count={jobs.ready} tone="ok" />
            <CountChip label="Overdue" count={jobs.overdue} tone="bad" />
          </div>
          <div className="mt-3 divide-y divide-black/5 border-t border-black/5 pt-1">
            <MiniRow label="Open job cards" value={jobs.open} />
            <MiniRow label="Waiting parts" value={jobs.waitingParts} valueClass="text-[#a18347]" />
            <MiniRow label="Completed today" value={jobs.completedToday} valueClass="text-[#46875c]" />
          </div>
        </Panel>
      </div>

      {/* 3 — trend charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Sales — last 12 months" icon={Banknote} description="Invoiced revenue per month (NPR)">
          {salesChart.length === 0 ? (
            <AdminEmpty icon={Banknote} title="No sales recorded yet" hint="Monthly revenue appears here after the first invoice is raised." />
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={salesChart} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="ovSalesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3681a6" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#3681a6" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#b8c8cf" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#6f7578' }}
                  tickLine={false}
                  axisLine={{ stroke: '#b8c8cf' }}
                  minTickGap={12}
                />
                <YAxis
                  tickFormatter={(v: number) => compact(v)}
                  tick={{ fontSize: 11, fill: '#6f7578' }}
                  tickLine={false}
                  axisLine={false}
                  width={48}
                />
                <Tooltip formatter={nprTooltip} contentStyle={TOOLTIP_STYLE} />
                <Area
                  type="monotone"
                  dataKey="total"
                  name="Revenue"
                  stroke="#3681a6"
                  strokeWidth={2}
                  fill="url(#ovSalesFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </Panel>

        <Panel title="Service jobs — last 6 months" icon={Wrench} description="Job cards opened per month">
          {serviceChart.length === 0 ? (
            <AdminEmpty icon={Wrench} title="No workshop activity" hint="Job card volume appears here once the workshop gets busy." />
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={serviceChart} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#b8c8cf" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#6f7578' }}
                  tickLine={false}
                  axisLine={{ stroke: '#b8c8cf' }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#6f7578' }}
                  tickLine={false}
                  axisLine={false}
                  width={36}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgba(161, 131, 71, 0.08)' }} />
                <Bar dataKey="count" name="Job cards" fill="#a18347" radius={[3, 3, 0, 0]} maxBarSize={30} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Panel>
      </div>

      {/* 4 — revenue mix & inventory value */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Sales by category (30 days)" icon={ShoppingBag} description="Revenue mix over the last 30 days">
          {data.salesByCategory30d.length === 0 ? (
            <AdminEmpty icon={ShoppingBag} title="No sales in this window" hint="Category revenue appears once invoices are raised." />
          ) : (
            <div className="space-y-4">
              {[...data.salesByCategory30d]
                .sort((a, b) => b.total - a.total)
                .map((row) => (
                  <div key={row.category} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-medium text-[#1a1b1c]">
                        {CATEGORY_LABELS[row.category] ?? humanize(row.category)}
                      </span>
                      <span className="font-mono text-sm font-semibold text-[#1a1b1c]">{formatNpr(row.total)}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-black/5">
                      <div
                        className="h-full rounded-full bg-[#3681a6]"
                        style={{ width: `${Math.max((row.total / maxCategoryTotal) * 100, 2)}%` }}
                      />
                    </div>
                  </div>
                ))}
            </div>
          )}
        </Panel>

        <Panel title="Inventory distribution" icon={Boxes} description="SKUs on hand and their stock value">
          {data.inventoryDistribution.length === 0 ? (
            <AdminEmpty icon={Boxes} title="Inventory is empty" hint="Stock value appears once parts and accessories are received." />
          ) : (
            <div className="divide-y divide-black/5">
              {data.inventoryDistribution.map((row) => (
                <div key={row.category} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#1a1b1c]">{humanize(row.category)}</p>
                    <p className="font-mono text-xs text-[#6f7578]">
                      {row.count} SKU{row.count === 1 ? '' : 's'} in stock
                    </p>
                  </div>
                  <p className="shrink-0 font-mono text-sm font-semibold text-[#1a1b1c]">{formatNpr(row.stockValue)}</p>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      {/* 5 — activity lists */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Recent sales" icon={Receipt} description="Latest invoices raised">
          {data.recentSales.length === 0 ? (
            <AdminEmpty icon={Receipt} title="No sales yet" hint="Invoices will appear here as soon as they are raised." />
          ) : (
            <ul className="max-h-[320px] divide-y divide-black/5 overflow-y-auto">
              {data.recentSales.slice(0, 8).map((s) => {
                const meta = computedPaymentMeta(s.paymentStatus);
                return (
                  <li
                    key={s.id}
                    className="flex items-center justify-between gap-3 rounded-md px-1 py-2.5 transition-colors hover:bg-[#eff0f1]/60"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#1a1b1c]">{s.customerName || '—'}</p>
                      <p className="truncate font-mono text-xs text-[#6f7578]">
                        {s.number ?? '—'} · {formatDate(s.date)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="font-mono text-sm font-semibold text-[#1a1b1c]">{formatNpr(s.total)}</span>
                      <MetaBadge label={meta.label} tone={meta.tone} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel title="Workshop — active job cards" icon={Wrench} description="Jobs currently on the floor">
          {data.activeJobCards.length === 0 ? (
            <AdminEmpty icon={Wrench} title="No active jobs" hint="Open job cards appear here while work is under way." />
          ) : (
            <ul className="max-h-[320px] divide-y divide-black/5 overflow-y-auto">
              {data.activeJobCards.slice(0, 8).map((j) => {
                const meta = jobStatusMeta(j.status);
                return (
                  <li
                    key={j.id}
                    className="flex items-center justify-between gap-3 rounded-md px-1 py-2.5 transition-colors hover:bg-[#eff0f1]/60"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#1a1b1c]">{j.customerName || '—'}</p>
                      <p className="truncate text-xs text-[#6f7578]">{j.bike}</p>
                      <p className="truncate font-mono text-xs text-[#6f7578]">
                        {j.number} · {formatDate(j.date)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="font-mono text-sm font-semibold text-[#1a1b1c]">{formatNpr(j.total)}</span>
                      <MetaBadge label={meta.label} tone={meta.tone} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel title="Reorder suggestions" icon={PackageOpen} description="At or below minimum stock">
          {data.lowStockItems.length === 0 ? (
            <AdminEmpty icon={PackageOpen} title="Stock levels healthy" hint="Nothing is at or below its minimum right now." />
          ) : (
            <ul className="max-h-[320px] divide-y divide-black/5 overflow-y-auto">
              {data.lowStockItems.slice(0, 8).map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-md px-1 py-2.5 transition-colors hover:bg-[#a18347]/5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#1a1b1c]">{item.name}</p>
                    <p className="truncate font-mono text-xs text-[#6f7578]">
                      {item.sku} · {humanize(item.category)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-sm font-semibold text-[#a18347]">
                      {item.stock} / {item.minStock}
                    </p>
                    <p className="text-xs text-[#6f7578]">stock / min</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* 6 — receivables & stock ledger */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Outstanding invoices" icon={HandCoins} description="Sales with an unpaid balance">
          {data.pendingPaymentsList.length === 0 ? (
            <AdminEmpty icon={HandCoins} title="Nothing outstanding" hint="Every invoice has been settled." />
          ) : (
            <ul className="max-h-[300px] divide-y divide-black/5 overflow-y-auto">
              {data.pendingPaymentsList.slice(0, 8).map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-md px-1 py-2.5 transition-colors hover:bg-[#eff0f1]/60"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#1a1b1c]">{p.customerName || '—'}</p>
                    <p className="truncate font-mono text-xs text-[#6f7578]">
                      {p.number ?? '—'} · {formatDate(p.date)}
                    </p>
                  </div>
                  <p className="shrink-0 font-mono text-sm font-semibold text-[#92453e]">{formatNpr(p.balance)}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Recent stock movements" icon={ArrowLeftRight} description="Latest inventory in and out">
          {data.recentMovements.length === 0 ? (
            <AdminEmpty icon={ArrowLeftRight} title="No movements recorded" hint="Stock movements appear here as parts are received, sold or adjusted." />
          ) : (
            <ul className="max-h-[300px] divide-y divide-black/5 overflow-y-auto">
              {data.recentMovements.slice(0, 8).map((m) => (
                <li
                  key={m.id}
                  className="flex items-center justify-between gap-3 rounded-md px-1 py-2.5 transition-colors hover:bg-[#eff0f1]/60"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#1a1b1c]">{m.product?.name ?? '—'}</p>
                    <p className="truncate font-mono text-xs text-[#6f7578]">
                      {m.reference ?? '—'} · {formatDate(m.createdAt)}
                    </p>
                    <div className="mt-1">
                      <MetaBadge label={humanize(m.type)} tone={MOVEMENT_TONES[m.type] ?? 'neutral'} />
                    </div>
                  </div>
                  <span
                    className={cn(
                      'shrink-0 font-mono text-sm font-semibold',
                      m.quantity > 0 ? 'text-[#46875c]' : m.quantity < 0 ? 'text-[#a18347]' : 'text-[#6f7578]',
                    )}
                  >
                    {signed(m.quantity)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
