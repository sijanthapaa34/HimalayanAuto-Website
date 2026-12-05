'use client';

// Dashboard shell — same chrome as the previous version (dark 60px-class
// sidebar with accent edge nav, mobile ink top bar + drawer, sticky white
// header with serif tab title). Modules talk to the Spring Boot backend
// through `src/lib/backend/services.ts` — no local data sources.

import { useEffect, useState } from 'react';
import {
  Bike,
  Boxes,
  ClipboardList,
  ExternalLink,
  FileBarChart,
  Globe,
  HandCoins,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageSearch,
  Users,
  Wrench,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { useApp, type DashboardTab } from '@/components/providers/AppProvider';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import type { UserResponse } from '@/lib/backend/types';
import { cn } from '@/lib/utils';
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
import { InlineSpinner } from './shared';

interface NavItem {
  tab: DashboardTab;
  label: string;
  icon: LucideIcon;
  roles?: string[];
}

const NAV_ITEMS: NavItem[] = [
  { tab: 'overview', label: 'Overview', icon: LayoutDashboard },
  { tab: 'sales', label: 'Sales', icon: HandCoins, roles: ['ADMIN', 'SALES'] },
  { tab: 'motorcycles', label: 'Motorcycles', icon: Bike },
  { tab: 'inventory', label: 'Parts & Accessories', icon: Boxes, roles: ['ADMIN', 'SERVICE'] },
  { tab: 'purchasing', label: 'Purchasing', icon: PackageSearch, roles: ['ADMIN', 'SERVICE'] },
  { tab: 'service', label: 'Workshop', icon: Wrench, roles: ['ADMIN', 'SERVICE'] },
  { tab: 'crm', label: 'Inquiries', icon: ClipboardList },
  { tab: 'customers', label: 'Customers', icon: Users },
  { tab: 'reports', label: 'Reports', icon: FileBarChart, roles: ['ADMIN'] },
  { tab: 'team', label: 'Team', icon: UserPlus, roles: ['ADMIN'] },
];

const TAB_TITLES: Record<DashboardTab, string> = {
  overview: 'Overview',
  sales: 'Sales',
  motorcycles: 'Motorcycles',
  inventory: 'Parts & Accessories',
  purchasing: 'Purchasing',
  service: 'Workshop',
  crm: 'Inquiries',
  customers: 'Customers',
  reports: 'Reports',
  team: 'Team',
};

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Admin',
  SERVICE: 'Service',
  SALES: 'Sales',
};

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

function Brand({ mini = false }: { mini?: boolean }) {
  return (
    <p className={cn('font-mono tracking-widest text-white', mini ? 'text-xs' : 'text-sm')}>
      CFMOTO <span className="text-accent-brand">POKHARA</span>
    </p>
  );
}

function DashboardNav({
  items,
  activeTab,
  onSelect,
}: {
  items: NavItem[];
  activeTab: DashboardTab;
  onSelect: (tab: DashboardTab) => void;
}) {
  return (
    <nav aria-label="Dashboard sections" className="scroll-area-dark flex-1 space-y-0.5 overflow-y-auto py-3">
      {items.map((item) => {
        const active = item.tab === activeTab;
        const Icon = item.icon;
        return (
          <button
            key={item.tab}
            type="button"
            onClick={() => onSelect(item.tab)}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex w-full items-center gap-3 rounded-none border-l-2 px-4 py-2.5 text-left text-sm transition-colors',
              active
                ? 'border-accent-brand bg-white/10 text-white'
                : 'border-transparent text-white/75 hover:bg-white/5 hover:text-white',
            )}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden />
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

function StaffPanel({ user, onNavigate }: { user: UserResponse; onNavigate?: () => void }) {
  const { switchToWebsite, logout } = useApp();
  const role = user.roles?.[0] ?? 'STAFF';

  async function handleLogout() {
    onNavigate?.();
    await logout();
    toast.success('Signed out');
  }

  return (
    <div>
      <div className="flex items-center gap-3">
        <Avatar className="h-9 w-9 border border-white/15">
          <AvatarFallback className="bg-white/10 font-mono text-xs text-white">
            {initials(user.fullName)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate text-sm text-white">{user.fullName}</p>
          <p className="truncate text-xs text-white/50">{ROLE_LABELS[role] ?? role}</p>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          className="flex-1 justify-start text-white/75 hover:bg-white/10 hover:text-white"
          onClick={() => {
            onNavigate?.();
            switchToWebsite();
          }}
        >
          <ExternalLink aria-hidden />
          View website
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Sign out"
          className="text-white/75 hover:bg-white/10 hover:text-white"
          onClick={() => void handleLogout()}
        >
          <LogOut aria-hidden />
        </Button>
      </div>
    </div>
  );
}

export function DashboardApp() {
  const { user, authLoading, switchToWebsite, dashboardTab, setDashboardTab } = useApp();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // If the active tab is not visible to this user's roles (e.g. after an
  // account switch), fall back to Overview instead of rendering forbidden data.
  useEffect(() => {
    if (authLoading || !user) return;
    const active = NAV_ITEMS.find((item) => item.tab === dashboardTab);
    if (active?.roles && !active.roles.some((r) => user.roles?.includes(r as never))) {
      setDashboardTab('overview');
    }
  }, [authLoading, user, dashboardTab, setDashboardTab]);

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-mist">
        <InlineSpinner className="h-6 w-6 text-accent-brand" />
      </div>
    );
  }

  if (!user) return <LoginScreen />;

  const visibleNav = NAV_ITEMS.filter((item) => !item.roles || item.roles.some((r) => user.roles?.includes(r as never)));

  function handleSelect(tab: DashboardTab) {
    setDashboardTab(tab);
    setMobileNavOpen(false);
  }

  function renderTab() {
    switch (dashboardTab) {
      case 'overview':
        return <OverviewModule />;
      case 'sales':
        return <SalesModule />;
      case 'motorcycles':
        return <MotorcyclesModule />;
      case 'inventory':
        return <InventoryModule />;
      case 'purchasing':
        return <PurchasingModule />;
      case 'service':
        return <ServiceModule />;
      case 'crm':
        return <CrmModule />;
      case 'customers':
        return <CustomersModule />;
      case 'reports':
        return <ReportsModule />;
      case 'team':
        return <TeamModule />;
      default:
        return <OverviewModule />;
    }
  }

  return (
    <div className="flex min-h-screen bg-mist">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-ink text-white/75 md:flex">
        <div className="border-b border-white/10 p-4">
          <Brand />
          <span className="mt-1 block text-[10px] uppercase tracking-[0.3em] text-white/40">
            Staff Dashboard
          </span>
        </div>
        <DashboardNav items={visibleNav} activeTab={dashboardTab} onSelect={handleSelect} />
        <div className="border-t border-white/10 p-3">
          <StaffPanel user={user} />
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <div className="sticky top-0 z-40 flex h-14 items-center justify-between bg-ink px-4 text-white md:hidden">
          <Brand mini />
          <Button
            variant="ghost"
            size="icon"
            aria-label="Open navigation menu"
            className="text-white hover:bg-white/10 hover:text-white"
            onClick={() => setMobileNavOpen(true)}
          >
            <Menu aria-hidden />
          </Button>
        </div>

        {/* Mobile navigation drawer */}
        <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
          <SheetContent
            side="left"
            className="w-72 gap-0 bg-ink p-0 text-white [&>button]:text-white"
          >
            <SheetHeader className="border-b border-white/10 p-4 text-left">
              <SheetTitle>
                <Brand />
              </SheetTitle>
              <SheetDescription className="sr-only">Staff dashboard navigation</SheetDescription>
            </SheetHeader>
            <DashboardNav items={visibleNav} activeTab={dashboardTab} onSelect={handleSelect} />
            <div className="mt-auto border-t border-white/10 p-3">
              <StaffPanel user={user} onNavigate={() => setMobileNavOpen(false)} />
            </div>
          </SheetContent>
        </Sheet>

        {/* Header */}
        <header className="sticky top-14 z-30 flex h-14 items-center justify-between border-b border-line bg-white px-4 md:top-0 md:px-6">
          <h1 className="truncate font-serif text-lg font-semibold text-ink">
            {TAB_TITLES[dashboardTab]}
          </h1>
          <div className="flex shrink-0 items-center gap-2">
            {user.roles?.map((r) => (
              <Badge key={r} variant="outline" className="hidden bg-white sm:inline-flex">
                {ROLE_LABELS[r] ?? r}
              </Badge>
            ))}
            <Button variant="outline" size="sm" onClick={switchToWebsite}>
              <Globe aria-hidden />
              View website
            </Button>
          </div>
        </header>

        {/* Tab content */}
        <main className="flex-1 p-4 md:p-6">
          <div className="mx-auto w-full max-w-6xl space-y-6">{renderTab()}</div>
        </main>
      </div>
    </div>
  );
}

export default DashboardApp;
