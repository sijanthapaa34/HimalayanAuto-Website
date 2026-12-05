'use client';

// Team module (ADMIN only — the dashboard shell gates the tab): staff accounts,
// role reference and account lifecycle (create / edit / activate / deactivate).
// Talks to the Spring backend through userService only.

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Pencil,
  RefreshCw,
  TriangleAlert,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { userService } from '@/lib/backend/services';
import { ApiError } from '@/lib/backend/client';
import { humanize } from '@/lib/backend/labels';
import {
  AdminEmpty,
  AdminSection,
  ConfirmButton,
  Field,
  InlineSpinner,
  MetaBadge,
  StatCard,
  TableSkeleton,
} from '../shared';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { RoleResponse, RoleSlug, UserManagementResponse, UserManagementSummary } from '@/lib/backend/types';

// ─── Constants & helpers ──────────────────────────────────────────────────

const ROLE_TONES: Record<RoleSlug, string> = {
  ADMIN: 'purple',
  SERVICE: 'info',
  SALES: 'accent',
};

function apiMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback;
}

function activeBadgeLabel(isActive: boolean): string {
  return isActive ? '● Active' : '○ Inactive';
}

/** Label / value row used inside the detail sheet. */
function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-[#b8c8cf]/70 py-1.5 last:border-b-0">
      <span className="shrink-0 text-xs font-medium uppercase tracking-wide text-[#6f7578]">{label}</span>
      <span className="min-w-0 text-right text-sm text-[#1a1b1c]">{children}</span>
    </div>
  );
}

/** Checkbox group over backend roles (roleIds payloads need role UUIDs). */
function RoleCheckGroup({
  roles,
  selected,
  onChange,
}: {
  roles: RoleResponse[];
  selected: string[];
  onChange: (roleIds: string[]) => void;
}) {
  return (
    <div className="space-y-1 rounded-md border border-[#b8c8cf] bg-[#eff0f1]/60 p-2">
      {roles.map((r) => {
        const checked = selected.includes(r.id);
        return (
          <label
            key={r.id}
            className="flex cursor-pointer items-start gap-2.5 rounded-md p-1.5 transition-colors hover:bg-white"
          >
            <Checkbox
              checked={checked}
              onCheckedChange={(c) => onChange(c === true ? [...selected, r.id] : selected.filter((id) => id !== r.id))}
              className="mt-0.5"
              aria-label={r.name}
            />
            <span className="min-w-0">
              <span className="block text-sm font-medium text-[#1a1b1c]">{r.name}</span>
              <span className="block font-mono text-[11px] text-[#6f7578]">{r.slug}</span>
            </span>
          </label>
        );
      })}
      {roles.length === 0 && <p className="p-1.5 text-xs text-[#6f7578]">Loading roles…</p>}
    </div>
  );
}

interface CreateFormState {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  roleIds: string[];
}

interface EditFormState {
  fullName: string;
  phone: string;
  roleIds: string[];
}

const EMPTY_CREATE_FORM: CreateFormState = { email: '', password: '', fullName: '', phone: '', roleIds: [] };

// ─── Module ───────────────────────────────────────────────────────────────

export function TeamModule() {
  // List + role reference
  const [users, setUsers] = useState<UserManagementSummary[] | null>(null);
  const [roles, setRoles] = useState<RoleResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Detail sheet
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<UserManagementResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  // Add-user dialog
  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState<CreateFormState>(EMPTY_CREATE_FORM);
  const [addError, setAddError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Edit dialog
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState<EditFormState>({ fullName: '', phone: '', roleIds: [] });
  const [editError, setEditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const total = users?.length ?? 0;
  const activeCount = users ? users.filter((u) => u.isActive).length : 0;
  const deactivated = total - activeCount;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setUsers(await userService.list());
    } catch (err) {
      setError(apiMessage(err, 'Could not load the team — check the connection and try again.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Roles are reference data — fetch once on mount.
  useEffect(() => {
    userService
      .roles()
      .then(setRoles)
      .catch(() => setRoles([]));
  }, []);

  const fetchDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    setDetailError(null);
    try {
      setDetail(await userService.get(id));
    } catch (err) {
      setDetailError(apiMessage(err, 'Could not load the account.'));
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    setDetail(null);
    if (detailId) void fetchDetail(detailId);
  }, [detailId, fetchDetail]);

  const reload = useCallback(async () => {
    await load();
    if (detailId) await fetchDetail(detailId);
  }, [load, detailId, fetchDetail]);

  function openAdd() {
    setAddForm(EMPTY_CREATE_FORM);
    setAddError(null);
    setAddOpen(true);
  }

  async function submitAdd(e: FormEvent) {
    e.preventDefault();
    setAddError(null);
    if (addForm.roleIds.length === 0) {
      setAddError('Pick at least one role — the backend requires roleIds.');
      return;
    }
    setCreating(true);
    try {
      const created = await userService.create({
        email: addForm.email.trim().toLowerCase(),
        password: addForm.password,
        fullName: addForm.fullName.trim(),
        phone: addForm.phone.trim() || undefined,
        roleIds: addForm.roleIds,
      });
      toast.success(`Account created for ${created.fullName}.`);
      setAddOpen(false);
      setAddForm(EMPTY_CREATE_FORM);
      await load();
    } catch (err) {
      // EMAIL_DUPLICATE (403), WEAK_PASSWORD (400), VALIDATION_ERROR … — surface the backend message.
      const msg = apiMessage(err, 'Could not create the account.');
      setAddError(msg);
      toast.error(msg);
    } finally {
      setCreating(false);
    }
  }

  function openEdit() {
    if (!detail) return;
    setEditForm({
      fullName: detail.fullName,
      phone: detail.phone ?? '',
      roleIds: roles.filter((r) => detail.roles.includes(r.slug)).map((r) => r.id),
    });
    setEditError(null);
    setEditOpen(true);
  }

  async function submitEdit(e: FormEvent) {
    e.preventDefault();
    if (!detail) return;
    setEditError(null);
    if (editForm.roleIds.length === 0) {
      setEditError('Keep at least one role — accounts without roles cannot sign in.');
      return;
    }
    setSaving(true);
    try {
      await userService.update(detail.id, {
        fullName: editForm.fullName.trim(),
        phone: editForm.phone.trim() || undefined,
        roleIds: editForm.roleIds,
      });
      toast.success('Account updated.');
      setEditOpen(false);
      await reload();
    } catch (err) {
      // CANNOT_CHANGE_OWN_ROLES and friends — surface the backend message.
      const msg = apiMessage(err, 'Could not update the account.');
      setEditError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  async function setActive(next: boolean) {
    if (!detail) return;
    const id = detail.id;
    const name = detail.fullName;
    setSaving(true);
    try {
      if (next) await userService.activate(id);
      else await userService.deactivate(id);
      toast.success(
        next ? `${name} can sign in again.` : `${name} deactivated — dashboard sign-in is disabled.`,
      );
      await reload();
    } catch (err) {
      toast.error(apiMessage(err, 'Action failed — please try again.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header + stats */}
      <AdminSection
        title="Team"
        description="Staff accounts, roles and dashboard access"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} aria-hidden />
              Refresh
            </Button>
            <Button onClick={openAdd} className="bg-[#3681a6] text-white hover:bg-[#2b6a8a]">
              <UserPlus className="h-4 w-4" aria-hidden />
              Add user
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <StatCard label="Total accounts" value={total} sub="Staff accounts in the showroom system" icon={Users} />
          <StatCard
            label="Active accounts"
            value={activeCount}
            sub={deactivated === 0 ? 'All accounts active' : `${deactivated} deactivated`}
            icon={UserCheck}
            tone="ok"
          />
        </div>
      </AdminSection>

      {/* List */}
      {error ? (
        <div className="space-y-3">
          <AdminEmpty icon={TriangleAlert} title="Couldn’t load the team" hint={error} />
          <div className="flex justify-center">
            <Button variant="outline" size="sm" onClick={() => void load()}>
              Try again
            </Button>
          </div>
        </div>
      ) : loading ? (
        <TableSkeleton rows={6} />
      ) : !users || users.length === 0 ? (
        <AdminEmpty
          icon={Users}
          title="No staff accounts yet"
          hint="Create the first account with the “Add user” button — new staff can sign in immediately."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-[#b8c8cf] bg-white shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="bg-[#eff0f1] hover:bg-[#eff0f1]">
                <TableHead>Name</TableHead>
                <TableHead>Roles</TableHead>
                <TableHead>Active</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium text-[#1a1b1c]">{u.fullName}</TableCell>
                  <TableCell>
                    <span className="flex flex-wrap gap-1">
                      {u.roles.map((slug) => (
                        <MetaBadge key={slug} label={humanize(slug)} tone={ROLE_TONES[slug] ?? 'neutral'} />
                      ))}
                    </span>
                  </TableCell>
                  <TableCell>
                    <MetaBadge
                      label={activeBadgeLabel(u.isActive)}
                      tone={u.isActive ? 'ok' : 'neutral'}
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" onClick={() => setDetailId(u.id)}>
                      Open details
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Role reference cards */}
      {roles.length > 0 && (
        <AdminSection title="Role reference" description="What each backend role unlocks">
          <div className="grid gap-3 sm:grid-cols-3">
            {roles.map((r) => (
              <div key={r.id} className="rounded-lg border border-[#b8c8cf] bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-serif text-sm font-semibold text-[#1a1b1c]">{r.name}</p>
                  <MetaBadge label={r.slug} tone={ROLE_TONES[r.slug] ?? 'neutral'} />
                </div>
                <p className="mt-1.5 min-h-[2.5rem] text-xs leading-relaxed text-[#6f7578]">
                  {r.description ?? '—'}
                </p>
                <p className="mt-1 font-mono text-[11px] uppercase tracking-wide text-[#6f7578]">
                  {r.permissions.length} permissions
                </p>
              </div>
            ))}
          </div>
        </AdminSection>
      )}

      {/* Add user dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle className="font-serif text-[#1a1b1c]">Add a staff account</DialogTitle>
            <DialogDescription>
              Creates the account on the backend. The new team member signs in with email + password.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitAdd} className="space-y-3">
            <Field label="Email" required hint="Used as the sign-in name — must be unique (EMAIL_DUPLICATE)">
              <Input
                type="email"
                required
                value={addForm.email}
                onChange={(e) => setAddForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="name@himalayanauto.com.np"
                autoComplete="off"
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label="Password"
                required
                hint="Min 10 chars with upper, lower and a digit — backend PasswordPolicy"
              >
                <Input
                  type="password"
                  required
                  minLength={10}
                  value={addForm.password}
                  onChange={(e) => setAddForm((f) => ({ ...f, password: e.target.value }))}
                  autoComplete="new-password"
                />
              </Field>
              <Field label="Phone">
                <Input
                  type="tel"
                  value={addForm.phone}
                  onChange={(e) => setAddForm((f) => ({ ...f, phone: e.target.value }))}
                  placeholder="98XXXXXXXX"
                />
              </Field>
            </div>
            <Field label="Full name" required>
              <Input
                required
                value={addForm.fullName}
                onChange={(e) => setAddForm((f) => ({ ...f, fullName: e.target.value }))}
                placeholder="e.g. Tashi Sherpa"
              />
            </Field>
            <div className="space-y-1.5">
              <span className="text-sm font-medium text-[#1a1b1c]">
                Roles <span className="text-[#92453e]">*</span>
              </span>
              <RoleCheckGroup
                roles={roles}
                selected={addForm.roleIds}
                onChange={(roleIds) => setAddForm((f) => ({ ...f, roleIds }))}
              />
            </div>
            {addError && (
              <p
                role="alert"
                className="rounded-md border border-[#92453e]/30 bg-[#92453e]/10 px-3 py-2 text-sm text-[#7a3932]"
              >
                {addError}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={creating}
                className="bg-[#3681a6] text-white hover:bg-[#2b6a8a]"
              >
                {creating && <InlineSpinner className="mr-2" />}
                Create account
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Details sheet */}
      <Sheet open={detailId !== null} onOpenChange={(open) => { if (!open) setDetailId(null); }}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="border-b border-[#b8c8cf] bg-white px-5 pb-4 pt-5">
            <SheetTitle className="font-serif text-xl text-[#1a1b1c]">{detail?.fullName ?? 'Account'}</SheetTitle>
            <SheetDescription className="text-sm text-[#6f7578]">
              {detail?.email ?? 'Loading account…'}
            </SheetDescription>
          </SheetHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[#eff0f1]/40 px-5 py-4">
            {detailError && (
              <div className="flex items-center gap-2 rounded-md border border-[#92453e]/30 bg-[#92453e]/10 px-3 py-2 text-sm text-[#7a3932]">
                <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden />
                <span>{detailError}</span>
              </div>
            )}
            {detailLoading && !detail && <TableSkeleton rows={5} />}

            {detail && (
              <div className="rounded-lg border border-[#b8c8cf] bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <MetaBadge
                    label={activeBadgeLabel(detail.isActive)}
                    tone={detail.isActive ? 'ok' : 'neutral'}
                  />
                  {detail.roles.map((slug) => (
                    <MetaBadge key={slug} label={humanize(slug)} tone={ROLE_TONES[slug] ?? 'neutral'} />
                  ))}
                </div>

                <div className="mt-3">
                  <MetaRow label="Email">
                    <a
                      href={`mailto:${detail.email}`}
                      className="font-mono text-xs text-[#2b6a8a] underline-offset-2 hover:underline"
                    >
                      {detail.email}
                    </a>
                  </MetaRow>
                  <MetaRow label="Phone">
                    {detail.phone ? <span className="font-mono text-xs">{detail.phone}</span> : '—'}
                  </MetaRow>
                  <MetaRow label="Roles">
                    <span className="inline-flex flex-wrap justify-end gap-1">
                      {detail.roles.length === 0
                        ? <span className="italic text-[#6f7578]">No roles</span>
                        : detail.roles.map((slug) => (
                            <MetaBadge key={slug} label={humanize(slug)} tone={ROLE_TONES[slug] ?? 'neutral'} />
                          ))}
                    </span>
                  </MetaRow>
                  <MetaRow label="Last sign-in">
                    {detail.lastLoginAt ? (
                      <span className="font-mono text-xs">{formatDateTime(detail.lastLoginAt)}</span>
                    ) : (
                      'Never signed in'
                    )}
                  </MetaRow>
                  <MetaRow label="Created">
                    <span className="font-mono text-xs">{formatDateTime(detail.createdAt)}</span>
                  </MetaRow>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={openEdit}>
                    <Pencil className="h-4 w-4" aria-hidden />
                    Edit
                  </Button>
                  <ConfirmButton
                    title={detail.isActive ? 'Deactivate this account?' : 'Reactivate this account?'}
                    description={
                      detail.isActive
                        ? `${detail.fullName} will lose dashboard access immediately. The account stays in the list and can be reactivated later.`
                        : `${detail.fullName} will be able to sign in again.`
                    }
                    confirmLabel={detail.isActive ? 'Deactivate' : 'Reactivate'}
                    destructive={detail.isActive}
                    onConfirm={() => void setActive(!detail.isActive)}
                    trigger={
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={saving}
                        className={cn(
                          detail.isActive
                            ? 'border-[#92453e]/40 text-[#7a3932] hover:bg-[#92453e]/10'
                            : 'border-[#46875c]/40 text-[#356b47] hover:bg-[#46875c]/10',
                        )}
                      >
                        {detail.isActive ? (
                          <UserX className="h-4 w-4" aria-hidden />
                        ) : (
                          <UserCheck className="h-4 w-4" aria-hidden />
                        )}
                        {detail.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                    }
                  />
                </div>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Edit dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle className="font-serif text-[#1a1b1c]">Edit account</DialogTitle>
            <DialogDescription>
              {detail ? `${detail.email} — role changes apply on the backend immediately.` : ''}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitEdit} className="space-y-3">
            <Field label="Full name" required>
              <Input
                required
                value={editForm.fullName}
                onChange={(e) => setEditForm((f) => ({ ...f, fullName: e.target.value }))}
              />
            </Field>
            <Field label="Phone">
              <Input
                type="tel"
                value={editForm.phone}
                onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="98XXXXXXXX"
              />
            </Field>
            <div className="space-y-1.5">
              <span className="text-sm font-medium text-[#1a1b1c]">
                Roles <span className="text-[#92453e]">*</span>
              </span>
              <RoleCheckGroup
                roles={roles}
                selected={editForm.roleIds}
                onChange={(roleIds) => setEditForm((f) => ({ ...f, roleIds }))}
              />
              <p className="text-xs text-[#6f7578]">
                Keep at least one role — the backend rejects removing your own last role with
                CANNOT_CHANGE_OWN_ROLES.
              </p>
            </div>
            {editError && (
              <p
                role="alert"
                className="rounded-md border border-[#92453e]/30 bg-[#92453e]/10 px-3 py-2 text-sm text-[#7a3932]"
              >
                {editError}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="bg-[#3681a6] text-white hover:bg-[#2b6a8a]"
              >
                {saving && <InlineSpinner className="mr-2" />}
                Save changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default TeamModule;
