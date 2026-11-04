'use client';

// Team roster with role reference. Staff creation is gated by staff.manage
// (owner + manager); other roles get a graceful restricted view.

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ShieldAlert, TriangleAlert, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '@/components/providers/AppProvider';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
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
import { apiGet, apiSend } from '@/lib/client-api';
import { formatDate } from '@/lib/format';
import { ROLE_LABELS, can, type Role } from '@/lib/rbac';
import type { AdminStaffInfo } from '@/lib/types';
import { cn } from '@/lib/utils';
import { AdminEmpty, AdminSection, Field, InlineSpinner, TableSkeleton } from './shared';

const ROLES: Role[] = ['OWNER', 'MANAGER', 'SALESPERSON', 'INVENTORY_MGR', 'PARTS_MGR'];

const ROLE_BADGE: Record<string, string> = {
  OWNER: 'bg-ink text-white',
  MANAGER: 'bg-accent-brand/10 text-accent-deep',
  SALESPERSON: 'bg-ok/10 text-[#38704c]',
  INVENTORY_MGR: 'bg-warn/12 text-[#7c6434]',
  PARTS_MGR: 'bg-infob/10 text-[#3a5674]',
};

const ROLE_NOTES: { role: Role; note: string }[] = [
  { role: 'OWNER', note: 'Full access including staff management' },
  { role: 'MANAGER', note: 'Everything except staff management' },
  { role: 'SALESPERSON', note: 'Own inquiries, test rides and inventory view (no costs)' },
  { role: 'INVENTORY_MGR', note: 'Motorcycle inventory, publishing and stock' },
  { role: 'PARTS_MGR', note: 'Parts catalog, stock and publishing' },
];

const HEAD = 'text-xs uppercase tracking-wide text-[#6f7578]';

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

interface NewStaffForm {
  name: string;
  email: string;
  role: Role;
  password: string;
}

const EMPTY_FORM: NewStaffForm = { name: '', email: '', role: 'SALESPERSON', password: '' };

export function TeamManager() {
  const { staff } = useApp();
  const canManage = can(staff?.role ?? '', 'staff.manage');

  const [list, setList] = useState<AdminStaffInfo[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<NewStaffForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const fetchStaff = useCallback(async () => {
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await apiGet<{ staff: AdminStaffInfo[] }>('/api/admin/staff');
      setList(res.staff ?? []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not load the team';
      if (/403|forbidden|permission/i.test(msg)) setForbidden(true);
      else setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchStaff();
  }, [fetchStaff]);

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (creating) return;
    setFormError(null);
    setCreating(true);
    try {
      await apiSend('/api/admin/staff', 'POST', form);
      toast.success(`${form.name} added to the team`);
      setDialogOpen(false);
      setForm(EMPTY_FORM);
      await fetchStaff();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not create this staff member');
    } finally {
      setCreating(false);
    }
  }

  if (loading && !list) return <TableSkeleton rows={5} />;

  if (forbidden) {
    return (
      <AdminEmpty
        icon={ShieldAlert}
        title="Only the owner and manager can view the team"
        hint="Ask the owner if you believe you need access to this area."
      />
    );
  }

  if (error && !list) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-line bg-white/60 px-6 py-12 text-center">
        <TriangleAlert className="h-8 w-8 text-bad" aria-hidden />
        <p className="font-medium text-ink">Could not load the team</p>
        <p className="max-w-sm text-sm text-[#6f7578]">{error}</p>
        <Button variant="outline" size="sm" onClick={() => void fetchStaff()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AdminSection
        title="Team & roles"
        description="People with dashboard access and their permission sets."
        actions={
          canManage && (
            <Button
              size="sm"
              className="bg-accent-brand text-white hover:bg-accent-deep"
              onClick={() => {
                setForm(EMPTY_FORM);
                setFormError(null);
                setDialogOpen(true);
              }}
            >
              <UserPlus aria-hidden />
              Add staff member
            </Button>
          )
        }
      >
        {(list?.length ?? 0) === 0 ? (
          <AdminEmpty
            icon={ShieldAlert}
            title="No staff accounts yet"
            hint={canManage ? 'Add your first staff member to get started.' : undefined}
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-line bg-white">
            <Table>
              <TableHeader>
                <TableRow className="bg-mist/60 hover:bg-mist/60">
                  <TableHead className={HEAD}>Name</TableHead>
                  <TableHead className={HEAD}>Email</TableHead>
                  <TableHead className={HEAD}>Role</TableHead>
                  <TableHead className={HEAD}>Status</TableHead>
                  <TableHead className={HEAD}>Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(list ?? []).map((s) => (
                  <TableRow key={s.id} className="h-12 hover:bg-mist/60">
                    <TableCell>
                      <span className="flex items-center gap-2.5">
                        <Avatar className="h-7 w-7 border border-line">
                          <AvatarFallback className="bg-ink/5 font-mono text-[10px] text-ink">
                            {initials(s.name)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="font-medium text-ink">{s.name}</span>
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-[#6f7578]">{s.email}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn('border-transparent', ROLE_BADGE[s.role])}>
                        {ROLE_LABELS[s.role] ?? s.role}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="flex items-center gap-1.5 text-sm text-ink">
                        <span
                          className={cn('h-1.5 w-1.5 rounded-full', s.active ? 'bg-ok' : 'bg-[#8a9095]')}
                          aria-hidden
                        />
                        {s.active ? 'Active' : 'Inactive'}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-[#6f7578]">
                      {formatDate(s.createdAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </AdminSection>

      <div className="rounded-lg border border-line bg-white p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-[#6f7578]">Role reference</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ROLE_NOTES.map(({ role, note }) => (
            <div key={role} className="rounded-md bg-mist p-3">
              <p className="text-sm font-medium text-ink">{ROLE_LABELS[role]}</p>
              <p className="mt-0.5 text-xs text-[#6f7578]">{note}</p>
            </div>
          ))}
        </div>
      </div>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setFormError(null);
        }}
      >
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Add staff member</DialogTitle>
            <DialogDescription>
              Creates an account with a role-based permission set.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <Field label="Full name" required>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                autoComplete="off"
                placeholder="e.g. Anish Gurung"
                required
              />
            </Field>
            <Field label="Email" required>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                autoComplete="off"
                placeholder="name@cfmotopokhara.com.np"
                required
              />
            </Field>
            <Field label="Role" required>
              <Select value={form.role} onValueChange={(v) => setForm((f) => ({ ...f, role: v as Role }))}>
                <SelectTrigger aria-label="Role">
                  <SelectValue placeholder="Choose a role" />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Temporary password" required hint="Minimum 8 characters. Share it securely with the staff member.">
              <Input
                type="password"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                autoComplete="new-password"
                minLength={8}
                required
              />
            </Field>
            {formError && (
              <p role="alert" className="text-sm text-bad">
                {formError}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={creating} onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={creating} className="bg-accent-brand text-white hover:bg-accent-deep">
                {creating && <InlineSpinner />}
                Add staff member
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
