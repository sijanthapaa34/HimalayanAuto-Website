'use client';

// Reports module — sales, service and customer-acquisition reports from
// /api/reports/* via reportService. A shared period picker (default: first day
// of the current month → today in Nepal time) feeds the sales and service
// reports as UTC day-boundary instants.

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AlertTriangle,
  Banknote,
  CalendarRange,
  CheckCircle2,
  ClipboardList,
  HandCoins,
  PackageOpen,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { ApiError } from '@/lib/backend/client';
import { humanize } from '@/lib/backend/labels';
import { reportService } from '@/lib/backend/services';
import type {
  CustomerAcquisitionReport,
  SalesReport,
  ServicePerformanceReport,
} from '@/lib/backend/types';
import { formatNpr, todayIso } from '@/lib/format';
import { AdminEmpty, Field, StatCard } from '../shared';

type ReportTab = 'sales' | 'service' | 'customers';

interface ReportState<T> {
  data: T | null;
  error: string | null;
}

// Period defaults — first day of the current month → today (Nepal time).
const DEFAULT_FROM = `${todayIso().slice(0, 7)}-01`;
const DEFAULT_TO = todayIso();

const TOOLTIP_STYLE = {
  borderRadius: 8,
  border: '1px solid #b8c8cf',
  background: '#ffffff',
  fontSize: 12,
} as const;

/** "2026-02-07" → "07 Feb". */
function dayLabel(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' });
}

/** Compact axis ticks: 12,50,000 → "12.5L". */
function compact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1e7) return `${(n / 1e7).toFixed(1)}Cr`;
  if (abs >= 1e5) return `${(n / 1e5).toFixed(1)}L`;
  if (abs >= 1e3) return `${(n / 1e3).toFixed(0)}K`;
  return `${n}`;
}

/** Date inputs → UTC day-boundary instants for the backend. */
function toInstants(from: string, to: string): { start: string; end: string } | null {
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (!iso.test(from) || !iso.test(to) || from > to) return null;
  return { start: `${from}T00:00:00.000Z`, end: `${to}T23:59:59.999Z` };
}

function errorMessage(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  if (e instanceof Error) return e.message;
  return 'Something went wrong while loading the report.';
}

const nprTooltip = (value: number | string | Array<number | string>): string => formatNpr(Number(value));

// ─── Shared report scaffolding ────────────────────────────────────────────

function ReportLoading({ cards, cardGrid }: { cards: number; cardGrid: string }) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading report">
      <div className={cn('grid gap-4', cardGrid)}>
        {Array.from({ length: cards }).map((_, i) => (
          <Skeleton key={i} className="h-[92px] rounded-lg" />
        ))}
      </div>
      <Skeleton className="h-72 rounded-lg" />
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-64 rounded-lg" />
        <Skeleton className="h-64 rounded-lg" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
    </div>
  );
}

function ReportError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Card className="border-[#92453e]/30 bg-[#92453e]/5">
      <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#92453e]" aria-hidden />
          <div>
            <p className="font-medium text-[#1a1b1c]">Could not load this report</p>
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

function ReportSection<T>({
  state,
  onRetry,
  cards,
  cardGrid,
  render,
}: {
  state: ReportState<T>;
  onRetry: () => void;
  cards: number;
  cardGrid: string;
  render: (data: T) => ReactNode;
}) {
  if (state.error) return <ReportError message={state.error} onRetry={onRetry} />;
  // data === null && no error → fetch in flight (also covers the first mount).
  if (!state.data) return <ReportLoading cards={cards} cardGrid={cardGrid} />;
  return <>{render(state.data)}</>;
}

interface BreakdownRow {
  key: string;
  label: string;
  units: number;
  revenue: number;
}

function BreakdownCard({
  title,
  labelHeader,
  rows,
  emptyTitle,
  emptyHint,
}: {
  title: string;
  labelHeader: string;
  rows: BreakdownRow[];
  emptyTitle: string;
  emptyHint: string;
}) {
  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="font-serif text-base font-semibold text-[#1a1b1c]">{title}</CardTitle>
        <CardDescription>
          {rows.length} row{rows.length === 1 ? '' : 's'} in period
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-0">
        {rows.length === 0 ? (
          <AdminEmpty icon={PackageOpen} title={emptyTitle} hint={emptyHint} />
        ) : (
          <div className="max-h-72 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{labelHeader}</TableHead>
                  <TableHead className="text-right">Units</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.key}>
                    <TableCell className="max-w-44 truncate font-medium text-[#1a1b1c]">{row.label}</TableCell>
                    <TableCell className="text-right font-mono">{row.units.toLocaleString('en-IN')}</TableCell>
                    <TableCell className="text-right font-mono">{formatNpr(row.revenue)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface PerformanceRow {
  key: string;
  label: string;
  jobs: number;
  money: number;
}

function PerformanceCard({
  title,
  labelHeader,
  moneyHeader,
  rows,
  emptyTitle,
  emptyHint,
}: {
  title: string;
  labelHeader: string;
  moneyHeader: string;
  rows: PerformanceRow[];
  emptyTitle: string;
  emptyHint: string;
}) {
  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="font-serif text-base font-semibold text-[#1a1b1c]">{title}</CardTitle>
        <CardDescription>
          {rows.length} row{rows.length === 1 ? '' : 's'} in period
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-0">
        {rows.length === 0 ? (
          <AdminEmpty icon={ClipboardList} title={emptyTitle} hint={emptyHint} />
        ) : (
          <div className="max-h-72 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{labelHeader}</TableHead>
                  <TableHead className="text-right">Job cards</TableHead>
                  <TableHead className="text-right">{moneyHeader}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.key}>
                    <TableCell className="max-w-44 truncate font-medium text-[#1a1b1c]">{row.label}</TableCell>
                    <TableCell className="text-right font-mono">{row.jobs.toLocaleString('en-IN')}</TableCell>
                    <TableCell className="text-right font-mono">{formatNpr(row.money)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Tab bodies ───────────────────────────────────────────────────────────

function SalesSection({ state, onRetry }: { state: ReportState<SalesReport>; onRetry: () => void }) {
  return (
    <ReportSection
      state={state}
      onRetry={onRetry}
      cards={3}
      cardGrid="sm:grid-cols-3"
      render={(r) => (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Invoices" value={r.totalSales.toLocaleString('en-IN')} icon={ShoppingCart} />
            <StatCard label="Revenue" value={formatNpr(r.totalRevenue)} icon={Banknote} tone="accent" />
            <StatCard label="Gross profit" value={formatNpr(r.totalGrossProfit)} icon={TrendingUp} tone="ok" />
          </div>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="font-serif text-base font-semibold text-[#1a1b1c]">Daily revenue</CardTitle>
              <CardDescription>Motorcycle and counter sales per day (NPR)</CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              {r.dailyRevenue.length === 0 ? (
                <AdminEmpty
                  icon={Banknote}
                  title="No revenue in this period"
                  hint="Try widening the date range and applying it again."
                />
              ) : (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart
                    data={r.dailyRevenue.map((d) => ({ label: dayLabel(d.date), revenue: d.revenue }))}
                    margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#b8c8cf" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#6f7578' }}
                      tickLine={false}
                      axisLine={{ stroke: '#b8c8cf' }}
                      minTickGap={16}
                    />
                    <YAxis
                      tickFormatter={(v: number) => compact(v)}
                      tick={{ fontSize: 11, fill: '#6f7578' }}
                      tickLine={false}
                      axisLine={false}
                      width={48}
                    />
                    <Tooltip
                      formatter={nprTooltip}
                      contentStyle={TOOLTIP_STYLE}
                      cursor={{ fill: 'rgba(54, 129, 166, 0.08)' }}
                    />
                    <Bar dataKey="revenue" name="Revenue" fill="#3681a6" radius={[3, 3, 0, 0]} maxBarSize={26} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 xl:grid-cols-3">
            <BreakdownCard
              title="By brand"
              labelHeader="Brand"
              rows={r.byBrand.map((b) => ({ key: b.brand, label: b.brand, units: b.units, revenue: b.revenue }))}
              emptyTitle="No brand sales"
              emptyHint="No motorcycles were invoiced in this period."
            />
            <BreakdownCard
              title="By model"
              labelHeader="Model"
              rows={r.byModel.map((m) => ({ key: m.model, label: m.model, units: m.units, revenue: m.revenue }))}
              emptyTitle="No model sales"
              emptyHint="No motorcycles were invoiced in this period."
            />
            <BreakdownCard
              title="By salesperson"
              labelHeader="Salesperson"
              rows={r.bySalesperson.map((s) => ({
                key: s.salespersonId ?? s.salespersonName ?? 'none',
                label: s.salespersonName || '—',
                units: s.units,
                revenue: s.revenue,
              }))}
              emptyTitle="No salesperson sales"
              emptyHint="Assignments appear once sales are recorded."
            />
          </div>
        </div>
      )}
    />
  );
}

function ServiceSection({ state, onRetry }: { state: ReportState<ServicePerformanceReport>; onRetry: () => void }) {
  return (
    <ReportSection
      state={state}
      onRetry={onRetry}
      cards={4}
      cardGrid="grid-cols-2 xl:grid-cols-4"
      render={(r) => (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatCard label="Job cards" value={r.totalJobCards.toLocaleString('en-IN')} icon={ClipboardList} />
            <StatCard label="Completed" value={r.completedJobCards.toLocaleString('en-IN')} icon={CheckCircle2} tone="ok" />
            <StatCard label="Cancelled" value={r.cancelledJobCards.toLocaleString('en-IN')} icon={XCircle} tone="bad" />
            <StatCard label="Service revenue" value={formatNpr(r.totalServiceRevenue)} icon={HandCoins} tone="accent" />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <PerformanceCard
              title="By service advisor"
              labelHeader="Advisor"
              moneyHeader="Revenue"
              rows={r.byAdvisor.map((a) => ({
                key: a.advisorId ?? a.advisorName ?? 'none',
                label: a.advisorName || '—',
                jobs: a.jobCards,
                money: a.revenue,
              }))}
              emptyTitle="No workshop activity"
              emptyHint="No job cards were opened in this period."
            />
            <PerformanceCard
              title="By technician"
              labelHeader="Technician"
              moneyHeader="Labour revenue"
              rows={r.byTechnician.map((t) => ({
                key: t.technicianId ?? t.technicianName ?? 'none',
                label: t.technicianName || '—',
                jobs: t.jobCards,
                money: t.labourRevenue,
              }))}
              emptyTitle="No labour booked"
              emptyHint="Technician labour appears once job cards are finalised."
            />
          </div>
        </div>
      )}
    />
  );
}

function CustomersSection({
  state,
  onRetry,
}: {
  state: ReportState<CustomerAcquisitionReport>;
  onRetry: () => void;
}) {
  return (
    <ReportSection
      state={state}
      onRetry={onRetry}
      cards={2}
      cardGrid="sm:grid-cols-2"
      render={(r) => (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <StatCard
              label="New customers this month"
              value={r.newCustomersThisMonth.toLocaleString('en-IN')}
              icon={UserPlus}
              tone="accent"
            />
            <StatCard label="Total customers" value={r.totalCustomers.toLocaleString('en-IN')} icon={Users} />
          </div>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="font-serif text-base font-semibold text-[#1a1b1c]">Acquisition by source</CardTitle>
              <CardDescription>Where current customers came from</CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              {r.bySource.length === 0 ? (
                <AdminEmpty
                  icon={Users}
                  title="No customer sources recorded"
                  hint="Sources appear once customers are added with a known origin."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Source</TableHead>
                      <TableHead className="text-right">Customers</TableHead>
                      <TableHead className="text-right">Share</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {r.bySource.map((row) => (
                      <TableRow key={row.source ?? 'none'}>
                        <TableCell className="font-medium text-[#1a1b1c]">
                          {row.source ? humanize(row.source) : '—'}
                        </TableCell>
                        <TableCell className="text-right font-mono">{row.count.toLocaleString('en-IN')}</TableCell>
                        <TableCell className="text-right font-mono">{Number(row.percentage).toFixed(1)}%</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    />
  );
}

// ─── Module ───────────────────────────────────────────────────────────────

export function ReportsModule() {
  const [activeTab, setActiveTab] = useState<ReportTab>('sales');
  const [fromInput, setFromInput] = useState(DEFAULT_FROM);
  const [toInput, setToInput] = useState(DEFAULT_TO);
  const [applied, setApplied] = useState(toInstants(DEFAULT_FROM, DEFAULT_TO) ?? { start: `${DEFAULT_FROM}T00:00:00.000Z`, end: `${DEFAULT_TO}T23:59:59.999Z` });
  const [sales, setSales] = useState<ReportState<SalesReport>>({ data: null, error: null });
  const [service, setService] = useState<ReportState<ServicePerformanceReport>>({ data: null, error: null });
  const [customers, setCustomers] = useState<ReportState<CustomerAcquisitionReport>>({ data: null, error: null });

  // Loaders only touch state after the response resolves — synchronous state
  // updates stay in event handlers below (see react-hooks/set-state-in-effect).
  const loadSales = useCallback(async (start: string, end: string) => {
    try {
      const data = await reportService.sales(start, end);
      setSales({ data, error: null });
    } catch (e) {
      setSales({ data: null, error: errorMessage(e) });
    }
  }, []);

  const loadService = useCallback(async (start: string, end: string) => {
    try {
      const data = await reportService.servicePerformance(start, end);
      setService({ data, error: null });
    } catch (e) {
      setService({ data: null, error: errorMessage(e) });
    }
  }, []);

  const loadCustomers = useCallback(async () => {
    try {
      const data = await reportService.customerAcquisition();
      setCustomers({ data, error: null });
    } catch (e) {
      setCustomers({ data: null, error: errorMessage(e) });
    }
  }, []);

  // Lazy-load the active tab's report whenever it has no data yet (first visit
  // or after Apply dropped the stale data via `applied` changing). The fetch is
  // scheduled on a macrotask so the effect body stays free of state updates
  // (react-hooks/set-state-in-effect).
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (activeTab === 'sales' && !sales.data && !sales.error) {
        void loadSales(applied.start, applied.end);
      } else if (activeTab === 'service' && !service.data && !service.error) {
        void loadService(applied.start, applied.end);
      } else if (activeTab === 'customers' && !customers.data && !customers.error) {
        void loadCustomers();
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activeTab, applied, loadSales, loadService, loadCustomers]);

  const retrySales = () => {
    setSales({ data: null, error: null });
    void loadSales(applied.start, applied.end);
  };

  const retryService = () => {
    setService({ data: null, error: null });
    void loadService(applied.start, applied.end);
  };

  const retryCustomers = () => {
    setCustomers({ data: null, error: null });
    void loadCustomers();
  };

  const applyPeriod = () => {
    const inst = toInstants(fromInput, toInput);
    if (!inst) {
      toast.error('Enter a valid date range — "from" must be on or before "to".');
      return;
    }
    // Commit the new period; the effect above refetches the active tab and the
    // other period-based report loads on its next visit.
    setApplied(inst);
    setSales((s) => (s.data ? { data: null, error: null } : s));
    setService((s) => (s.data ? { data: null, error: null } : s));
  };

  const periodLocked = activeTab === 'customers';

  return (
    <div className="space-y-6">
      {/* Common period picker */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3">
          <Field label="From" className="w-44">
            <Input
              type="date"
              value={fromInput}
              max={toInput}
              disabled={periodLocked}
              onChange={(e) => setFromInput(e.target.value)}
              className="min-h-11 bg-white"
            />
          </Field>
          <Field label="To" className="w-44">
            <Input
              type="date"
              value={toInput}
              min={fromInput}
              disabled={periodLocked}
              onChange={(e) => setToInput(e.target.value)}
              className="min-h-11 bg-white"
            />
          </Field>
          <Button
            onClick={applyPeriod}
            disabled={periodLocked}
            className="min-h-11 bg-[#3681a6] text-white hover:bg-[#2b6a8a]"
          >
            <CalendarRange className="h-4 w-4" aria-hidden /> Apply
          </Button>
          <p className="ml-auto max-w-56 text-xs text-[#6f7578]">
            {periodLocked
              ? 'Customer acquisition is reported for the current month.'
              : 'Days are covered in full — each range spans midnight to midnight (UTC).'}
          </p>
        </CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as ReportTab)}>
        <TabsList className="h-11 w-fit">
          <TabsTrigger value="sales" className="min-h-11 px-5">
            Sales
          </TabsTrigger>
          <TabsTrigger value="service" className="min-h-11 px-5">
            Service
          </TabsTrigger>
          <TabsTrigger value="customers" className="min-h-11 px-5">
            Customers
          </TabsTrigger>
        </TabsList>

        <TabsContent value="sales" className="mt-4">
          <SalesSection state={sales} onRetry={retrySales} />
        </TabsContent>
        <TabsContent value="service" className="mt-4">
          <ServiceSection state={service} onRetry={retryService} />
        </TabsContent>
        <TabsContent value="customers" className="mt-4">
          <CustomersSection state={customers} onRetry={retryCustomers} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
