'use client';

// Small shared widgets for the staff dashboard (used by all manager screens).

import { type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

export function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  tone = 'default',
  onClick,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon?: LucideIcon;
  tone?: 'default' | 'accent' | 'warn' | 'ok' | 'bad';
  onClick?: () => void;
}) {
  const toneRing: Record<string, string> = {
    default: 'border-[#b8c8cf] bg-white',
    accent: 'border-[#3681a6]/30 bg-[#3681a6]/5',
    warn: 'border-[#a18347]/30 bg-[#a18347]/5',
    ok: 'border-[#46875c]/30 bg-[#46875c]/5',
    bad: 'border-[#92453e]/30 bg-[#92453e]/5',
  };
  const Wrapper = onClick ? 'button' : 'div';
  return (
    <Wrapper
      onClick={onClick}
      className={cn(
        'flex items-start gap-3 rounded-lg border p-4 text-left shadow-sm transition',
        toneRing[tone],
        onClick && 'hover:shadow-md hover:-translate-y-px cursor-pointer',
      )}
    >
      {Icon && (
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#1a1b1c]/5 text-[#334650]">
          <Icon className="h-4.5 w-4.5" />
        </span>
      )}
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-[#6f7578]">{label}</p>
        <p className="mt-0.5 font-mono text-2xl font-semibold text-[#1a1b1c]">{value}</p>
        {sub && <p className="mt-0.5 truncate text-xs text-[#6f7578]">{sub}</p>}
      </div>
    </Wrapper>
  );
}

export function AdminSection({ title, description, children, actions }: { title: string; description?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-serif text-lg font-semibold text-[#1a1b1c]">{title}</h2>
          {description && <p className="text-sm text-[#6f7578]">{description}</p>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export function AdminEmpty({ icon: Icon, title, hint }: { icon: LucideIcon; title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#b8c8cf] bg-white/60 px-6 py-12 text-center">
      <Icon className="h-8 w-8 text-[#8a9095]" />
      <p className="font-medium text-[#1a1b1c]">{title}</p>
      {hint && <p className="max-w-sm text-sm text-[#6f7578]">{hint}</p>}
    </div>
  );
}

export function Field({ label, hint, required, children, className }: { label: string; hint?: string; required?: boolean; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      <span className="text-sm font-medium text-[#1a1b1c]">
        {label}
        {required && <span className="ml-0.5 text-[#92453e]">*</span>}
      </span>
      {children}
      {hint && <span className="block text-xs text-[#6f7578]">{hint}</span>}
    </label>
  );
}

export function ConfirmButton({
  onConfirm,
  title,
  description,
  trigger,
  destructive = true,
  confirmLabel = 'Confirm',
}: {
  onConfirm: () => void | Promise<void>;
  title: string;
  description?: string;
  trigger: ReactNode;
  destructive?: boolean;
  confirmLabel?: string;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <DialogFooter>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            onClick={() => {
              void onConfirm();
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function InlineSpinner({ className }: { className?: string }) {
  return <Loader2 className={cn('h-4 w-4 animate-spin', className)} aria-label="Loading" />;
}

/** Colored pill for any backend status — tone comes from `labels.ts`. */
export function MetaBadge({ label, tone, className }: { label: string; tone: string; className?: string }) {
  const classes: Record<string, string> = {
    ok: 'bg-[#46875c]/10 text-[#356b47] border-[#46875c]/25',
    warn: 'bg-[#a18347]/10 text-[#7d6436] border-[#a18347]/25',
    bad: 'bg-[#92453e]/10 text-[#7a3932] border-[#92453e]/25',
    info: 'bg-[#466a8e]/10 text-[#3a5878] border-[#466a8e]/25',
    neutral: 'bg-black/5 text-[#4b5257] border-black/10',
    accent: 'bg-[#3681a6]/10 text-[#2b6a8a] border-[#3681a6]/25',
    purple: 'bg-[#7c5ca8]/10 text-[#5f4483] border-[#7c5ca8]/25',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium',
        classes[tone] ?? classes.neutral,
        className,
      )}
    >
      {label}
    </span>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading data">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-11 animate-pulse rounded-md bg-black/5" style={{ animationDelay: `${i * 80}ms` }} />
      ))}
    </div>
  );
}
