'use client';

// Staff dashboard shell for the Spring Boot backend: JWT login gate, dark
// sidebar with role-aware modules, sticky header. Every module talks to the
// backend through `src/lib/backend/services.ts` — no local data sources.

import { useEffect } from 'react';
import {
  Bike,
  Boxes,
  ClipboardList,
  FileBarChart,
  HandCoins,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageSearch,
  ShieldCheck,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useApp, type DashboardTab } from '@/components/providers/AppProvider';
import { BrandMark } from '@/components/brand/BrandMark';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { humanize } from '@/lib/backend/labels';
import { LoginScreen } from './LoginScreen';
import { OverviewModule } from './modules/OverviewModule';
import { MotorcyclesModule } from './modules/MotorcyclesModule';
import { InventoryModule } from './modules/InventoryModule';
import { PurchasingModule } from './modules/PurchasingModule';
import { SalesModule } from './modules/SalesModule';
import { CustomersModule } from './modules/CustomersModule';
import { ServiceModule } from './modules/ServiceModule';
import { CrmModule } from './modules/CrmModule';
import { TeamModule } from './modules/TeamModule';
import { ReportsModule } from './modules/ReportsModule';

const ROLE_TONES: Record<string, string> = {
  ADMIN: 'bg-[#7c5ca8]/15 text-[#5f4483]',
  SERVICE: 'bg-[#466a8e]/15 text-[#3a5878]',
  SALES: 'bg-[#3681a6]/15 text-[#2b6a8a]',
};

const MODULES: {
  tab: DashboardTab;
  label: string;
  icon: typeof LayoutDashboard;
  roles: string[];
  blurb: string;
}[] = [
  { tab: 'overview', label: 'Overview', icon: LayoutDashboard, roles: ['ADMIN', 'SERVICE', 'SALES'], blurb: 'Showroom health at a glance' },
  { tab: 'sales', label: 'Sales', icon: HandCoins, roles: ['ADMIN', 'SALES'], blurb: 'Invoices, POS checkout and payments' },
  { tab: 'motorcycles', label: 'Motorcycle stock', icon: Bike, roles: ['ADMIN', 'SERVICE', 'SALES'], blurb: 'Units, lifecycle and reservations' },
  { tab: 'inventory', label: 'Parts & accessories', icon: Boxes, roles: ['ADMIN', 'SERVICE'], blurb: 'Stock, pricing and movements' },
  { tab: 'purchasing', label: 'Purchasing', icon: PackageSearch, roles: ['ADMIN', 'SERVICE'], blurb: 'Purchase orders and suppliers' },
  { tab: 'service', label: 'Workshop', icon: Wrench, roles: ['ADMIN', 'SERVICE'], blurb: 'Job cards and technicians' },
  { tab: 'crm', label: 'Leads', icon: ClipboardList, roles: ['ADMIN', 'SERVICE', 'SALES'], blurb: 'Inquiries and test rides' },
  { tab: 'customers', label: 'Customers', icon: Users, roles: ['ADMIN', 'SERVICE', 'SALES'], blurb: 'Customer directory' },
  { tab: 'reports', label: 'Reports', icon: FileBarChart, roles: ['ADMIN'], blurb: 'Sales, service and CRM reports' },
  { tab: 'team', label: 'Team', icon: UserPlus, roles: ['ADMIN'], blurb: 'Staff accounts and roles' },
];

function NavList({ current, allowed, onPick }: { current: DashboardTab; allowed: typeof MODULES; onPick: (t: DashboardTab) => void }) {
  return (
    <nav aria-label="Dashboard modules" className="space-y-1">
      {allowed.map((m) => {
        const active = current === m.tab;
        return (
          <button
            key={m.tab}
            type="button"
            onClick={() => onPick(m.tab)}
            aria-current={active ? 'page' : undefined}
            title={m.blurb}
            className={cn(
              'group flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#3681a6]',
              active ? 'bg-white/10 text-white' : 'text-white/70 hover:bg-white/5 hover:text-white',
            )}
          >
            <span
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors',
                active ? 'bg-[#3681a6] text-white' : 'bg-white/5 text-white/60 group-hover:text-white',
              )}
            >
              <m.icon className="h-4 w-4" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{m.label}</span>
              <span className="hidden truncate text-[11px] text-white/40 xl:block">{m.blurb}</span>
            </span>
            <span
              className={cn(
                'ml-auto h-5 w-0.5 rounded-full transition-colors',
                active ? 'bg-[#3681a6]' : 'bg-transparent',
              )}
              aria-hidden
            />
          </button>
        );
      })}
    </nav>
  );
}

function StaffCard({ onLogout, onWebsite }: { onLogout: () => void; onWebsite: () => void }) {
  const { user } = useApp();
  const initials = (user?.fullName ?? '?')
    .split(/\s+/)
    .map((w) => w.charAt(0))
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const role = user?.roles?.[0] ?? 'STAFF';
  return (
    <div className="border-t border-white/10 p-3">
      <div className="flex items-center gap-3 rounded-md px-1 py-1">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#3681a6]/20 font-mono text-xs font-bold text-white">
          {initials}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-white">{user?.fullName}</p>
          <span className={cn('mt-0.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider', ROLE_TONES[role] ?? 'bg-white/10 text-white/70')}>
            {humanize(role)}
          </span>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Button
          size="sm"
          variant="ghost"
          onClick={onWebsite}
          className="h-9 text-white/70 hover:bg-white/5 hover:text-white"
        >
          View website
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={onLogout}
          className="h-9 text-white/70 hover:bg-[#92453e]/20 hover:text-[#e4b1aa]"
        >
          <LogOut className="h-4 w-4" aria-hidden /> Sign out
        </Button>
      </div>
    </div>
  );
}

export function DashboardApp() {
  const { user, authLoading, dashboardTab, setDashboardTab, switchToWebsite, logout } = useApp();

  useEffect(() => {
    document.title = 'Staff Dashboard — Himalayan Auto Nexus';
  }, []);

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#eff0f1]" aria-busy="true">
        <div className="flex items-center gap-3 rounded-lg border border-[#b8c8cf] bg-white px-6 py-4 shadow-sm">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#3681a6] border-t-transparent" aria-hidden />
          <span className="text-sm text-[#6f7578]">Restoring your session…</span>
        </div>
      </div>
    );
  }

  if (!user) return <LoginScreen />;

  const allowed = MODULES.filter((m) => m.roles.some((r) => user.roles?.includes(r as never)));
  const current = allowed.some((m) => m.tab === dashboardTab) ? dashboardTab : allowed[0]?.tab ?? 'overview';
  const meta = MODULES.find((m) => m.tab === current);

  function pick(t: DashboardTab) {
    setDashboardTab(t);
  }

  return (
    <div className="flex min-h-screen bg-[#eff0f1] text-[#1a1b1c]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col bg-[#1a1b1c] md:flex xl:w-[288px]">
        <div className="flex items-center gap-3 px-4 py-4">
          <BrandMark size="sm" />
        </div>
        <p className="px-4 pb-2 font-mono text-[10px] uppercase tracking-[0.28em] text-white/35">
          Showroom operations
        </p>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3 [scrollbar-width:thin]">
          <NavList current={current} allowed={allowed} onPick={pick} />
        </div>
        <StaffCard onLogout={() => void logout()} onWebsite={switchToWebsite} />
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[#b8c8cf] bg-white/95 backdrop-blur">
          <div className="flex h-14 items-center gap-3 px-4 md:px-6">
            {/* Mobile nav */}
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="text-[#334650] md:hidden" aria-label="Open navigation">
                  <Menu className="h-5 w-5" aria-hidden />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[280px] border-0 bg-[#1a1b1c] p-0 text-white">
                <SheetHeader className="px-4 pt-4">
                  <SheetTitle asChild>
                    <div>
                      <BrandMark size="sm" />
                    </div>
                  </SheetTitle>
                </SheetHeader>
                <div className="mt-4 min-h-0 flex-1 overflow-y-auto px-2">
                  <NavList current={current} allowed={allowed} onPick={pick} />
                </div>
                <StaffCard onLogout={() => void logout()} onWebsite={switchToWebsite} />
              </SheetContent>
            </Sheet>

            <div className="min-w-0">
              <h1 className="truncate font-serif text-lg font-semibold leading-tight">{meta?.label}</h1>
              <p className="hidden truncate text-xs text-[#6f7578] sm:block">{meta?.blurb}</p>
            </div>

            <div className="ml-auto flex items-center gap-2">
              {user.roles?.map((r) => (
                <Badge key={r} className={cn('rounded-md border-0 font-semibold uppercase tracking-wider', ROLE_TONES[r] ?? 'bg-black/10 text-[#4b5257]')}>
                  <ShieldCheck className="mr-1 h-3 w-3" aria-hidden />
                  {humanize(r)}
                </Badge>
              ))}
              <Button
                size="sm"
                variant="outline"
                onClick={switchToWebsite}
                className="hidden border-[#b8c8cf] text-[#334650] hover:bg-[#eff0f1] sm:inline-flex"
              >
                View website
              </Button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 md:px-6 md:py-8">
          {current === 'overview' && <OverviewModule />}
          {current === 'sales' && <SalesModule />}
          {current === 'motorcycles' && <MotorcyclesModule />}
          {current === 'inventory' && <InventoryModule />}
          {current === 'purchasing' && <PurchasingModule />}
          {current === 'service' && <ServiceModule />}
          {current === 'crm' && <CrmModule />}
          {current === 'customers' && <CustomersModule />}
          {current === 'reports' && <ReportsModule />}
          {current === 'team' && <TeamModule />}
        </main>
      </div>
    </div>
  );
}

export default DashboardApp;
