'use client';

// Dashboard › Motorcycles — inventory table, publish workflow and the full
// create/edit dialog for the dealership's motorcycle listings.

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from 'react';
import {
  Archive,
  Bike,
  Eye,
  EyeOff,
  Globe,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { SafeImage } from '@/components/SafeImage';
import {
  AdminEmpty,
  Field,
  InlineSpinner,
  TableSkeleton,
} from '@/components/dashboard/shared';
import { PublishStatusBadge, StockStatusBadge } from '@/components/status-badges';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { useApp } from '@/components/providers/AppProvider';
import { apiGet, apiSend, apiUpload } from '@/lib/client-api';
import { formatDate, formatNpr } from '@/lib/format';
import {
  PUBLISH_STATUSES,
  PUBLISH_STATUS_LABELS,
  STOCK_STATUSES,
  STOCK_STATUS_LABELS,
} from '@/lib/public-status';
import { can } from '@/lib/rbac';
import type { AdminMotorcycle } from '@/lib/types';

// ─── Local constants & helpers ─────────────────────────────────────────

const CATEGORIES = ['Naked', 'Adventure Touring', 'Supersport', 'Dual-sport', 'ATV', 'Electric'] as const;

const KEY_SPEC_FIELDS = [
  { key: 'engine', label: 'Engine' },
  { key: 'power', label: 'Max power' },
  { key: 'torque', label: 'Torque' },
  { key: 'weight', label: 'Kerb weight' },
  { key: 'fuelCapacity', label: 'Fuel capacity' },
  { key: 'seatHeight', label: 'Seat height' },
] as const;

type KeySpecKey = (typeof KEY_SPEC_FIELDS)[number]['key'];

interface SpecSection {
  name: string;
  rows: { key: string; value: string }[];
}

const DEFAULT_SPEC_SECTION_NAMES = ['Engine', 'Transmission', 'Chassis & Suspension', 'Dimensions & Electrical'];

function blankSpecSections(): SpecSection[] {
  return DEFAULT_SPEC_SECTION_NAMES.map((name) => ({ name, rows: [{ key: '', value: '' }] }));
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong';
}

interface MotoForm {
  name: string;
  slug: string;
  slugTouched: boolean;
  category: string;
  year: string;
  priceNpr: string;
  description: string;
  images: string[];
  colors: { name: string; hex: string }[];
  keySpecs: Record<KeySpecKey, string>;
  fullSpecs: SpecSection[];
  tagline: string;
  engineImage: string;
  designImages: string[];
  lifestyleImages: string[];
  features: { title: string; description: string; image: string }[];
  heroCallouts: { label: string; x: string; y: string }[];
  unitsInStock: string;
  stockStatus: string;
  featured: boolean;
  manualUrl: string;
  seoTitle: string;
  seoDescription: string;
  internalNotes: string;
}

function emptyForm(): MotoForm {
  return {
    name: '',
    slug: '',
    slugTouched: false,
    category: 'Naked',
    year: '2026',
    priceNpr: '',
    description: '',
    images: [],
    colors: [],
    keySpecs: { engine: '', power: '', torque: '', weight: '', fuelCapacity: '', seatHeight: '' },
    fullSpecs: blankSpecSections(),
    tagline: '',
    engineImage: '',
    designImages: [],
    lifestyleImages: [],
    features: [],
    heroCallouts: [],
    unitsInStock: '1',
    stockStatus: 'AVAILABLE',
    featured: false,
    manualUrl: '',
    seoTitle: '',
    seoDescription: '',
    internalNotes: '',
  };
}

function formFromRow(m: AdminMotorcycle): MotoForm {
  const keySpecs: Record<KeySpecKey, string> = {
    engine: '',
    power: '',
    torque: '',
    weight: '',
    fuelCapacity: '',
    seatHeight: '',
  };
  for (const f of KEY_SPEC_FIELDS) keySpecs[f.key] = m.keySpecs?.[f.key] ?? '';
  const sections: SpecSection[] = Object.entries(m.fullSpecs ?? {}).map(([name, rows]) => ({
    name,
    rows: Object.entries(rows).map(([key, value]) => ({ key, value })),
  }));
  return {
    name: m.name,
    slug: m.slug,
    slugTouched: true,
    category: m.category,
    year: String(m.year),
    priceNpr: String(m.priceNpr),
    description: m.description ?? '',
    images: [...(m.images ?? [])],
    colors: (m.colors ?? []).map((c) => ({ name: c.name, hex: c.hex })),
    keySpecs,
    fullSpecs: sections.length > 0 ? sections : blankSpecSections(),
    tagline: m.tagline ?? '',
    engineImage: m.engineImage ?? '',
    designImages: [...(m.designImages ?? [])],
    lifestyleImages: [...(m.lifestyleImages ?? [])],
    features: (m.features ?? []).map((f) => ({
      title: f.title,
      description: f.description,
      image: f.image ?? '',
    })),
    heroCallouts: (m.heroCallouts ?? []).map((c) => ({
      label: c.label,
      x: String(c.x),
      y: String(c.y),
    })),
    unitsInStock: String(m.unitsInStock ?? 0),
    stockStatus: m.stockStatus || 'AVAILABLE',
    featured: Boolean(m.featured),
    manualUrl: m.manualUrl ?? '',
    seoTitle: m.seoTitle ?? '',
    seoDescription: m.seoDescription ?? '',
    internalNotes: m.internalNotes ?? '',
  };
}

function EditorSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="border-b border-line pb-1.5 text-xs font-semibold uppercase tracking-wide text-[#6f7578]">
        {title}
      </h3>
      {children}
    </section>
  );
}

/** Add-image row: file upload (routed by the dialog's uploadTarget) + URL paste. */
function AddImageUrlRow({
  onAdd,
  onPickFile,
  uploading,
}: {
  onAdd: (url: string) => void;
  onPickFile: () => void;
  uploading: boolean;
}) {
  const [url, setUrl] = useState('');
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-9"
        onClick={onPickFile}
        disabled={uploading}
      >
        {uploading ? <InlineSpinner /> : <Upload className="h-4 w-4" />} Upload image
      </Button>
      <div className="flex min-w-56 flex-1 items-center gap-2">
        <Input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="…or paste an image URL"
          aria-label="Image URL"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-9"
          disabled={!url.trim()}
          onClick={() => {
            onAdd(url.trim());
            setUrl('');
          }}
        >
          Add
        </Button>
      </div>
    </div>
  );
}

/** Ordered image list editor: rows with thumbs, plus the add/upload row. */
function GalleryEditor({
  items,
  onChange,
  onPickFile,
  uploading,
  emptyHint,
}: {
  items: string[];
  onChange: (next: string[]) => void;
  onPickFile: () => void;
  uploading: boolean;
  emptyHint?: string;
}) {
  return (
    <div className="space-y-2">
      {items.map((url, i) => (
        <div key={`${url}-${i}`} className="flex items-center gap-2 rounded-md border border-line bg-white p-1.5">
          <SafeImage src={url} alt={`Image ${i + 1}`} className="h-11 w-16 rounded object-cover" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-[#6f7578]">{url}</p>
            <p className="text-[11px] font-medium text-ok">Frame {i + 1}</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 text-bad"
            aria-label={`Remove image ${i + 1}`}
            onClick={() => onChange(items.filter((_, j) => j !== i))}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ))}
      <AddImageUrlRow
        onAdd={(url) => onChange([...items, url])}
        onPickFile={onPickFile}
        uploading={uploading}
      />
      {emptyHint ? <p className="text-xs text-[#6f7578]">{emptyHint}</p> : null}
    </div>
  );
}

// ─── Component ─────────────────────────────────────────────────────────

export function MotorcyclesManager() {
  const { staff, navigate } = useApp();
  const role = staff?.role ?? '';
  const edit = can(role, 'motorcycles.edit');
  const publish = can(role, 'motorcycles.publish');
  const del = can(role, 'motorcycles.delete');

  const [rows, setRows] = useState<AdminMotorcycle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState('');
  const [pubFilter, setPubFilter] = useState('ALL');
  const [stockFilter, setStockFilter] = useState('ALL');

  const [editing, setEditing] = useState<AdminMotorcycle | 'new' | null>(null);
  const [form, setForm] = useState<MotoForm>(emptyForm);
  const [imageUrl, setImageUrl] = useState('');
  const [newSectionName, setNewSectionName] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadTarget, setUploadTarget] = useState('images');
  const fileRef = useRef<HTMLInputElement>(null);

  const [pendingDelete, setPendingDelete] = useState<AdminMotorcycle | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<{ motorcycles: AdminMotorcycle[] }>('/api/admin/motorcycles');
      setRows(res.motorcycles ?? []);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const refetch = useCallback(() => load(), [load]);

  const filtered = useMemo(
    () =>
      rows.filter((m) => {
        if (pubFilter !== 'ALL' && m.publishStatus !== pubFilter) return false;
        if (stockFilter !== 'ALL' && m.stockStatus !== stockFilter) return false;
        const needle = q.trim().toLowerCase();
        if (
          needle &&
          !m.name.toLowerCase().includes(needle) &&
          !m.slug.toLowerCase().includes(needle)
        )
          return false;
        return true;
      }),
    [rows, q, pubFilter, stockFilter],
  );

  const editingRow = editing && editing !== 'new' ? editing : null;

  // ── Dialog open helpers ──

  function openCreate() {
    setForm(emptyForm());
    setImageUrl('');
    setNewSectionName('');
    setEditing('new');
  }

  function openEdit(m: AdminMotorcycle) {
    setForm(formFromRow(m));
    setImageUrl('');
    setNewSectionName('');
    setEditing(m);
  }

  // ── Mutations ──

  async function setPublishStatus(
    m: AdminMotorcycle,
    action: 'PUBLISH' | 'UNPUBLISH' | 'ARCHIVE',
  ) {
    try {
      await apiSend(`/api/admin/motorcycles/${m.id}/publish`, 'POST', { action });
      toast.success(
        action === 'PUBLISH'
          ? 'Published — now live on the website'
          : action === 'UNPUBLISH'
            ? 'Unpublished — removed from the website'
            : 'Archived — hidden from the website',
      );
      void refetch();
    } catch (err) {
      toast.error(errMsg(err));
    }
  }

  async function handleDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await apiSend(`/api/admin/motorcycles/${pendingDelete.id}`, 'DELETE');
      toast.success(`Deleted “${pendingDelete.name}”`);
      setPendingDelete(null);
      void refetch();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setDeleting(false);
    }
  }

  async function handleUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const res = await apiUpload<{ url: string }>('/api/admin/upload', file);
      const url = res.url;
      setForm((f) => {
        switch (uploadTarget) {
          case 'images':
            return { ...f, images: [...f.images, url] };
          case 'designImages':
            return { ...f, designImages: [...f.designImages, url] };
          case 'lifestyleImages':
            return { ...f, lifestyleImages: [...f.lifestyleImages, url] };
          case 'engineImage':
            return { ...f, engineImage: url };
          default: {
            const m = /^feature-(\d+)$/.exec(uploadTarget);
            if (m) {
              const idx = Number(m[1]);
              return {
                ...f,
                features: f.features.map((ft, i) => (i === idx ? { ...ft, image: url } : ft)),
              };
            }
            return f;
          }
        }
      });
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setUploading(false);
    }
  }

  /** Point the shared hidden file input at a specific list, then open it. */
  function pickFile(target: string) {
    setUploadTarget(target);
    fileRef.current?.click();
  }

  async function handleSave() {
    if (!editing) return;
    const name = form.name.trim();
    if (!name) {
      toast.error('Name is required');
      return;
    }
    const year = Number(form.year);
    if (!Number.isInteger(year) || year < 1990 || year > 2100) {
      toast.error('Enter a valid model year');
      return;
    }
    const price = Number(form.priceNpr);
    if (!Number.isFinite(price) || price < 0) {
      toast.error('Enter a valid price');
      return;
    }
    const units = Number(form.unitsInStock);
    if (!Number.isInteger(units) || units < 0) {
      toast.error('Units in stock must be 0 or more');
      return;
    }
    const keySpecs: Record<string, string> = {};
    for (const f of KEY_SPEC_FIELDS) {
      const v = form.keySpecs[f.key].trim();
      if (v) keySpecs[f.key] = v;
    }
    const fullSpecs: Record<string, Record<string, string>> = {};
    for (const section of form.fullSpecs) {
      const sName = section.name.trim();
      const rows: [string, string][] = section.rows
        .filter((r) => r.key.trim() !== '')
        .map((r) => [r.key.trim(), r.value.trim()]);
      if (sName && rows.length > 0) fullSpecs[sName] = Object.fromEntries(rows);
    }
    const body = {
      name,
      slug: form.slug.trim() || slugify(name),
      category: form.category,
      year,
      priceNpr: Math.round(price),
      description: form.description,
      images: form.images,
      colors: form.colors
        .filter((c) => c.name.trim() !== '')
        .map((c) => ({ name: c.name.trim(), hex: c.hex })),
      keySpecs,
      fullSpecs,
      tagline: form.tagline.trim(),
      engineImage: form.engineImage.trim(),
      designImages: form.designImages.filter((u) => u.trim() !== ''),
      lifestyleImages: form.lifestyleImages.filter((u) => u.trim() !== ''),
      features: form.features
        .filter((f) => f.title.trim() !== '')
        .map((f) => ({
          title: f.title.trim(),
          description: f.description,
          ...(f.image.trim() ? { image: f.image.trim() } : {}),
        })),
      heroCallouts: form.heroCallouts
        .filter((c) => c.label.trim() !== '')
        .map((c) => ({
          label: c.label.trim(),
          x: Math.min(100, Math.max(0, Number(c.x) || 0)),
          y: Math.min(100, Math.max(0, Number(c.y) || 0)),
        })),
      unitsInStock: units,
      stockStatus: form.stockStatus,
      featured: form.featured,
      manualUrl: form.manualUrl.trim(),
      seoTitle: form.seoTitle.trim(),
      seoDescription: form.seoDescription.trim(),
      internalNotes: form.internalNotes,
    };
    setSaving(true);
    try {
      if (editing === 'new') await apiSend('/api/admin/motorcycles', 'POST', body);
      else await apiSend(`/api/admin/motorcycles/${editing.id}`, 'PUT', body);
      toast.success('Motorcycle saved');
      setEditing(null);
      void refetch();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  }

  // ── Render ──

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a9095]" aria-hidden />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name or slug"
            aria-label="Search motorcycles"
            className="w-52 pl-8"
          />
        </div>
        <Select value={pubFilter} onValueChange={setPubFilter}>
          <SelectTrigger className="w-36" aria-label="Filter by publish status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All publishing</SelectItem>
            {PUBLISH_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {PUBLISH_STATUS_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={stockFilter} onValueChange={setStockFilter}>
          <SelectTrigger className="w-40" aria-label="Filter by stock status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All stock</SelectItem>
            {STOCK_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {STOCK_STATUS_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {edit && (
          <Button
            className="ml-auto min-h-11 bg-accent-brand text-white hover:bg-accent-deep"
            onClick={openCreate}
          >
            <Plus /> New motorcycle
          </Button>
        )}
      </div>

      {loading && <TableSkeleton rows={8} />}

      {!loading && error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-bad/30 bg-bad/5 p-3 text-sm text-bad">
          <span>{error}</span>
          <Button variant="outline" size="sm" className="min-h-9" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      )}

      {!loading && !error && rows.length === 0 && (
        <div className="space-y-3">
          <AdminEmpty
            icon={Bike}
            title="No motorcycles yet"
            hint="Create your first listing — it goes live when published."
          />
          {edit && (
            <div className="flex justify-center">
              <Button
                className="min-h-11 bg-accent-brand text-white hover:bg-accent-deep"
                onClick={openCreate}
              >
                <Plus /> New motorcycle
              </Button>
            </div>
          )}
        </div>
      )}

      {!loading && !error && rows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-line bg-white">
          <Table>
            <TableHeader>
              <TableRow className="border-line">
                <TableHead className="text-xs">Thumbnail</TableHead>
                <TableHead className="text-xs">Motorcycle</TableHead>
                <TableHead className="text-xs">Price</TableHead>
                <TableHead className="text-xs">Stock</TableHead>
                <TableHead className="text-xs">Publishing</TableHead>
                <TableHead className="text-xs">Updated</TableHead>
                <TableHead className="text-right text-xs">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((m) => (
                <TableRow key={m.id} className="border-line">
                  <TableCell>
                    <SafeImage
                      src={m.images?.[0] ?? null}
                      alt={m.name}
                      className="h-11 w-16 rounded object-cover"
                    />
                  </TableCell>
                  <TableCell>
                    <p className="font-medium text-ink">{m.name}</p>
                    <p className="text-xs text-[#6f7578]">
                      {m.category} · {m.year}
                    </p>
                  </TableCell>
                  <TableCell className="font-mono text-sm whitespace-nowrap">{formatNpr(m.priceNpr)}</TableCell>
                  <TableCell>
                    <p className="font-mono text-sm">{m.unitsInStock}</p>
                    <StockStatusBadge status={m.stockStatus} className="mt-1" />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <PublishStatusBadge status={m.publishStatus} />
                      {m.featured && (
                        <Star
                          className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
                          role="img"
                          aria-label="Featured"
                        />
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs whitespace-nowrap text-[#6f7578]">
                    {formatDate(m.updatedAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="min-h-9"
                          aria-label={`Actions for ${m.name}`}
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-56">
                        {edit && (
                          <DropdownMenuItem onSelect={() => openEdit(m)}>
                            <Pencil /> Edit
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          onSelect={() => navigate({ page: 'motorcycle-detail', slug: m.slug })}
                        >
                          <Eye /> Preview on website
                        </DropdownMenuItem>
                        {publish && m.publishStatus === 'PUBLISHED' && (
                          <>
                            <DropdownMenuItem onSelect={() => void setPublishStatus(m, 'UNPUBLISH')}>
                              <EyeOff /> Unpublish
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => void setPublishStatus(m, 'ARCHIVE')}>
                              <Archive /> Archive
                            </DropdownMenuItem>
                          </>
                        )}
                        {publish && (m.publishStatus === 'DRAFT' || m.publishStatus === 'UNPUBLISHED') && (
                          <DropdownMenuItem onSelect={() => void setPublishStatus(m, 'PUBLISH')}>
                            <Globe /> Publish
                          </DropdownMenuItem>
                        )}
                        {del && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-bad focus:text-bad"
                              onSelect={() => setPendingDelete(m)}
                            >
                              <Trash2 /> Delete…
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow className="border-line">
                  <TableCell colSpan={7} className="py-8 text-center text-sm text-[#6f7578]">
                    No motorcycles match the current filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Delete confirmation */}
      <Dialog
        open={pendingDelete !== null}
        onOpenChange={(o) => {
          if (!o) setPendingDelete(null);
        }}
      >
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Delete this motorcycle?</DialogTitle>
            <DialogDescription>
              “{pendingDelete?.name}” will be permanently removed from the inventory. This cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => void handleDelete()} disabled={deleting}>
              {deleting ? <InlineSpinner /> : <Trash2 className="h-4 w-4" />} Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create / edit dialog */}
      <Dialog
        open={editing !== null}
        onOpenChange={(o) => {
          if (!o) setEditing(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto scroll-area sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {editing === 'new' ? 'New motorcycle' : `Edit — ${editingRow?.name ?? 'motorcycle'}`}
            </DialogTitle>
            <DialogDescription>
              {editing === 'new'
                ? 'Listings appear on the public website once they are published.'
                : 'Changes to published motorcycles are visible on the website immediately.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            {/* Basics */}
            <EditorSection title="Basics">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Name" required>
                  <Input
                    value={form.name}
                    onChange={(e) => {
                      const name = e.target.value;
                      setForm((f) => ({ ...f, name, slug: f.slugTouched ? f.slug : slugify(name) }));
                    }}
                    placeholder="e.g. 450 NK"
                  />
                </Field>
                <Field label="Slug" hint="URL segment">
                  <Input
                    value={form.slug}
                    onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value, slugTouched: true }))}
                    placeholder="e.g. 450-nk"
                  />
                </Field>
                <Field label="Category">
                  <Select
                    value={form.category}
                    onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Model year">
                  <Input
                    type="number"
                    min={1990}
                    max={2100}
                    value={form.year}
                    onChange={(e) => setForm((f) => ({ ...f, year: e.target.value }))}
                  />
                </Field>
                <Field label="Price" required>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-[#6f7578]">
                      NPR
                    </span>
                    <Input
                      type="number"
                      min={0}
                      className="pl-12 font-mono"
                      value={form.priceNpr}
                      onChange={(e) => setForm((f) => ({ ...f, priceNpr: e.target.value }))}
                      placeholder="1269900"
                    />
                  </div>
                </Field>
                <Field
                  label="Tagline"
                  className="sm:col-span-2"
                  hint="One bold line shown under the model name on the detail page."
                >
                  <Input
                    value={form.tagline}
                    onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
                    placeholder="e.g. Race-bred, road-ready."
                  />
                </Field>
                <Field
                  label="Description"
                  className="sm:col-span-2"
                  hint="2–3 paragraphs. Blank lines split paragraphs — the 3rd paragraph onwards feed the Engine & performance chapter."
                >
                  <Textarea
                    rows={5}
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  />
                </Field>
              </div>
            </EditorSection>

            {/* Availability */}
            <EditorSection title="Availability">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Units in stock" hint="Physical units at Buddha Chowk">
                  <Input
                    type="number"
                    min={0}
                    className="font-mono"
                    value={form.unitsInStock}
                    onChange={(e) => setForm((f) => ({ ...f, unitsInStock: e.target.value }))}
                  />
                </Field>
                <Field label="Stock status">
                  <Select
                    value={form.stockStatus}
                    onValueChange={(v) => setForm((f) => ({ ...f, stockStatus: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STOCK_STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {STOCK_STATUS_LABELS[s]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <div className="flex items-center gap-3 pt-6 sm:pt-8">
                  <Switch
                    id="moto-featured"
                    checked={form.featured}
                    onCheckedChange={(v) => setForm((f) => ({ ...f, featured: v }))}
                  />
                  <label htmlFor="moto-featured" className="text-sm font-medium text-ink">
                    Show on homepage featured row
                  </label>
                </div>
              </div>
            </EditorSection>

            {/* Media */}
            <EditorSection title="Media">
              <div className="space-y-2">
                {form.images.map((url, i) => (
                  <div
                    key={`${url}-${i}`}
                    className="flex items-center gap-2 rounded-md border border-line bg-white p-1.5"
                  >
                    <SafeImage src={url} alt={`Image ${i + 1}`} className="h-11 w-16 rounded object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs text-[#6f7578]">{url}</p>
                      {i === 0 && <p className="text-[11px] font-medium text-ok">Primary photo</p>}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-bad"
                      aria-label={`Remove image ${i + 1}`}
                      onClick={() =>
                        setForm((f) => ({ ...f, images: f.images.filter((_, j) => j !== i) }))
                      }
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleUpload(e)}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-9"
                    onClick={() => pickFile('images')}
                    disabled={uploading}
                  >
                    {uploading ? <InlineSpinner /> : <Upload className="h-4 w-4" />} Upload image
                  </Button>
                  <div className="flex min-w-56 flex-1 items-center gap-2">
                    <Input
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="…or paste an image URL"
                      aria-label="Image URL"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-9"
                      disabled={!imageUrl.trim()}
                      onClick={() => {
                        setForm((f) => ({ ...f, images: [...f.images, imageUrl.trim()] }));
                        setImageUrl('');
                      }}
                    >
                      Add
                    </Button>
                  </div>
                </div>
                <p className="text-xs text-[#6f7578]">First image is the primary photo.</p>
              </div>
            </EditorSection>

            {/* Hero photo callouts */}
            <EditorSection title="Hero photo callouts">
              <p className="text-xs text-[#6f7578]">
                Floating labels pinned over the hero photo (desktop). Position in percent — x: 0
                (left) → 100 (right), y: 0 (top) → 100 (bottom). Leave empty to hide.
              </p>
              {form.heroCallouts.map((c, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input
                    value={c.label}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        heroCallouts: f.heroCallouts.map((x, j) =>
                          j === i ? { ...x, label: e.target.value } : x,
                        ),
                      }))
                    }
                    placeholder="Label (e.g. Brembo caliper)"
                    className="flex-1"
                    aria-label={`Callout ${i + 1} label`}
                  />
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={c.x}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        heroCallouts: f.heroCallouts.map((x, j) =>
                          j === i ? { ...x, x: e.target.value } : x,
                        ),
                      }))
                    }
                    placeholder="x %"
                    className="w-20 shrink-0 font-mono"
                    aria-label={`Callout ${i + 1} x percent`}
                  />
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={c.y}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        heroCallouts: f.heroCallouts.map((x, j) =>
                          j === i ? { ...x, y: e.target.value } : x,
                        ),
                      }))
                    }
                    placeholder="y %"
                    className="w-20 shrink-0 font-mono"
                    aria-label={`Callout ${i + 1} y percent`}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 shrink-0 text-bad"
                    aria-label={`Remove callout ${c.label || i + 1}`}
                    onClick={() =>
                      setForm((f) => ({ ...f, heroCallouts: f.heroCallouts.filter((_, j) => j !== i) }))
                    }
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-9"
                onClick={() =>
                  setForm((f) => ({
                    ...f,
                    heroCallouts: [...f.heroCallouts, { label: '', x: '50', y: '50' }],
                  }))
                }
              >
                <Plus /> Add callout
              </Button>
            </EditorSection>

            {/* Design & styling gallery */}
            <EditorSection title="Design & styling gallery">
              <GalleryEditor
                items={form.designImages}
                onChange={(designImages) => setForm((f) => ({ ...f, designImages }))}
                onPickFile={() => pickFile('designImages')}
                uploading={uploading}
                emptyHint="Studio frames for the “Sculpted by the wind” chapter. When empty, the website falls back to photos 2+ of the Media list."
              />
            </EditorSection>

            {/* Engine & performance */}
            <EditorSection title="Engine & performance">
              <div className="space-y-2">
                {form.engineImage ? (
                  <div className="flex items-center gap-2 rounded-md border border-line bg-white p-1.5">
                    <SafeImage
                      src={form.engineImage}
                      alt="Engine image"
                      className="h-11 w-16 rounded object-cover"
                    />
                    <p className="min-w-0 flex-1 truncate text-xs text-[#6f7578]">{form.engineImage}</p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-bad"
                      aria-label="Remove engine image"
                      onClick={() => setForm((f) => ({ ...f, engineImage: '' }))}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : null}
                <AddImageUrlRow
                  onAdd={(url) => setForm((f) => ({ ...f, engineImage: url }))}
                  onPickFile={() => pickFile('engineImage')}
                  uploading={uploading}
                />
                <p className="text-xs text-[#6f7578]">
                  Engine close-up shown beside the performance chapter. The big numbers below it come
                  from the Key specs section.
                </p>
              </div>
            </EditorSection>

            {/* Features & technology */}
            <EditorSection title="Features & technology chapters">
              <p className="text-xs text-[#6f7578]">
                Big storytelling chapters (like CFMOTO’s “SMART” block) — each with a title, a short
                description and an optional photo. They appear in this order.
              </p>
              {form.features.map((f, i) => (
                <div key={i} className="space-y-2 rounded-md border border-line p-3">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-semibold text-[#6f7578]">Chapter {i + 1}</p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="ml-auto h-8 w-8 text-bad"
                      aria-label={`Remove chapter ${i + 1}`}
                      onClick={() =>
                        setForm((fst) => ({ ...fst, features: fst.features.filter((_, j) => j !== i) }))
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  <Input
                    value={f.title}
                    onChange={(e) =>
                      setForm((fst) => ({
                        ...fst,
                        features: fst.features.map((x, j) =>
                          j === i ? { ...x, title: e.target.value } : x,
                        ),
                      }))
                    }
                    placeholder="Chapter title (e.g. 5-inch TFT display)"
                    aria-label={`Chapter ${i + 1} title`}
                  />
                  <Textarea
                    rows={3}
                    value={f.description}
                    onChange={(e) =>
                      setForm((fst) => ({
                        ...fst,
                        features: fst.features.map((x, j) =>
                          j === i ? { ...x, description: e.target.value } : x,
                        ),
                      }))
                    }
                    placeholder="What should riders know about it?"
                    aria-label={`Chapter ${i + 1} description`}
                  />
                  <div className="flex items-center gap-2">
                    {f.image ? (
                      <>
                        <SafeImage
                          src={f.image}
                          alt={`Chapter ${i + 1} image`}
                          className="h-11 w-16 rounded object-cover"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-bad"
                          aria-label={`Remove chapter ${i + 1} image`}
                          onClick={() =>
                            setForm((fst) => ({
                              ...fst,
                              features: fst.features.map((x, j) =>
                                j === i ? { ...x, image: '' } : x,
                              ),
                            }))
                          }
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </>
                    ) : null}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-9"
                      onClick={() => pickFile(`feature-${i}`)}
                      disabled={uploading}
                    >
                      {uploading && uploadTarget === `feature-${i}` ? (
                        <InlineSpinner />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}{' '}
                      Upload image
                    </Button>
                    <Input
                      value={f.image}
                      onChange={(e) =>
                        setForm((fst) => ({
                          ...fst,
                          features: fst.features.map((x, j) =>
                            j === i ? { ...x, image: e.target.value } : x,
                          ),
                        }))
                      }
                      placeholder="…or paste an image URL"
                      className="flex-1"
                      aria-label={`Chapter ${i + 1} image URL`}
                    />
                  </div>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-9"
                onClick={() =>
                  setForm((f) => ({
                    ...f,
                    features: [...f.features, { title: '', description: '', image: '' }],
                  }))
                }
              >
                <Plus /> Add chapter
              </Button>
            </EditorSection>

            {/* Lifestyle photography */}
            <EditorSection title="Lifestyle photography">
              <GalleryEditor
                items={form.lifestyleImages}
                onChange={(lifestyleImages) => setForm((f) => ({ ...f, lifestyleImages }))}
                onPickFile={() => pickFile('lifestyleImages')}
                uploading={uploading}
                emptyHint="Atmospheric riding shots for the “Made for the long way home” mosaic."
              />
            </EditorSection>

            {/* Colors */}
            <EditorSection title="Colors">
              <div className="space-y-2">
                {form.colors.map((c, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Input
                      value={c.name}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          colors: f.colors.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)),
                        }))
                      }
                      placeholder="Color name"
                      className="flex-1"
                      aria-label={`Color ${i + 1} name`}
                    />
                    <input
                      type="color"
                      value={c.hex}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          colors: f.colors.map((x, j) => (j === i ? { ...x, hex: e.target.value } : x)),
                        }))
                      }
                      className="h-9 w-12 shrink-0 cursor-pointer rounded border border-line bg-white p-1"
                      aria-label={`Color ${i + 1} swatch`}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 shrink-0 text-bad"
                      aria-label={`Remove color ${c.name || i + 1}`}
                      onClick={() =>
                        setForm((f) => ({ ...f, colors: f.colors.filter((_, j) => j !== i) }))
                      }
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-9"
                  onClick={() => setForm((f) => ({ ...f, colors: [...f.colors, { name: '', hex: '#1a1b1c' }] }))}
                >
                  <Plus /> Add color
                </Button>
              </div>
            </EditorSection>

            {/* Key specs */}
            <EditorSection title="Key specs">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {KEY_SPEC_FIELDS.map((f) => (
                  <Field key={f.key} label={f.label}>
                    <Input
                      value={form.keySpecs[f.key]}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          keySpecs: { ...prev.keySpecs, [f.key]: e.target.value },
                        }))
                      }
                    />
                  </Field>
                ))}
              </div>
            </EditorSection>

            {/* Full specifications */}
            <EditorSection title="Full specifications">
              <div className="space-y-3">
                {form.fullSpecs.map((section, si) => (
                  <div key={si} className="space-y-2 rounded-md border border-line p-3">
                    <div className="flex items-center gap-2">
                      <Input
                        value={section.name}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            fullSpecs: f.fullSpecs.map((s, i) =>
                              i === si ? { ...s, name: e.target.value } : s,
                            ),
                          }))
                        }
                        placeholder="Section name"
                        className="font-medium"
                        aria-label={`Section ${si + 1} name`}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 shrink-0 text-bad"
                        aria-label={`Remove section ${section.name || si + 1}`}
                        onClick={() =>
                          setForm((f) => ({ ...f, fullSpecs: f.fullSpecs.filter((_, i) => i !== si) }))
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    {section.rows.map((row, ri) => (
                      <div key={ri} className="flex items-center gap-2">
                        <Input
                          value={row.key}
                          onChange={(e) =>
                            setForm((f) => ({
                              ...f,
                              fullSpecs: f.fullSpecs.map((s, i) =>
                                i === si
                                  ? {
                                      ...s,
                                      rows: s.rows.map((r, j) =>
                                        j === ri ? { ...r, key: e.target.value } : r,
                                      ),
                                    }
                                  : s,
                              ),
                            }))
                          }
                          placeholder="Spec (e.g. Displacement)"
                          className="w-44 shrink-0 sm:w-52"
                          aria-label={`Section ${section.name || si + 1}, row ${ri + 1} key`}
                        />
                        <Input
                          value={row.value}
                          onChange={(e) =>
                            setForm((f) => ({
                              ...f,
                              fullSpecs: f.fullSpecs.map((s, i) =>
                                i === si
                                  ? {
                                      ...s,
                                      rows: s.rows.map((r, j) =>
                                        j === ri ? { ...r, value: e.target.value } : r,
                                      ),
                                    }
                                  : s,
                              ),
                            }))
                          }
                          placeholder="Value (e.g. 292 cc)"
                          className="flex-1"
                          aria-label={`Section ${section.name || si + 1}, row ${ri + 1} value`}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-9 w-9 shrink-0 text-bad"
                          aria-label={`Remove row ${row.key || ri + 1}`}
                          onClick={() =>
                            setForm((f) => ({
                              ...f,
                              fullSpecs: f.fullSpecs.map((s, i) =>
                                i === si ? { ...s, rows: s.rows.filter((_, j) => j !== ri) } : s,
                              ),
                            }))
                          }
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-9"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          fullSpecs: f.fullSpecs.map((s, i) =>
                            i === si ? { ...s, rows: [...s.rows, { key: '', value: '' }] } : s,
                          ),
                        }))
                      }
                    >
                      <Plus /> Add row
                    </Button>
                  </div>
                ))}
                <div className="flex items-center gap-2">
                  <Input
                    value={newSectionName}
                    onChange={(e) => setNewSectionName(e.target.value)}
                    placeholder="New section name"
                    className="w-56"
                    aria-label="New section name"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-9"
                    disabled={!newSectionName.trim()}
                    onClick={() => {
                      setForm((f) => ({
                        ...f,
                        fullSpecs: [...f.fullSpecs, { name: newSectionName.trim(), rows: [{ key: '', value: '' }] }],
                      }));
                      setNewSectionName('');
                    }}
                  >
                    <Plus /> Add section
                  </Button>
                </div>
              </div>
            </EditorSection>

            {/* Owner's manual */}
            <EditorSection title="Owner's manual">
              <Field
                label="Manual document link"
                hint="Shown on the public Owner's Manual page — paste a PDF URL (e.g. /manuals/450mt.pdf or https://…). Leave empty to hide the download button."
              >
                <Input
                  value={form.manualUrl}
                  onChange={(e) => setForm((f) => ({ ...f, manualUrl: e.target.value }))}
                  placeholder="/manuals/450mt.pdf"
                />
              </Field>
            </EditorSection>

            {/* SEO */}
            <EditorSection title="SEO">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="SEO title" hint={`${form.seoTitle.length}/60`}>
                  <Input
                    value={form.seoTitle}
                    maxLength={60}
                    onChange={(e) => setForm((f) => ({ ...f, seoTitle: e.target.value }))}
                    placeholder="Defaults to the motorcycle name"
                  />
                </Field>
                <Field
                  label="Meta description"
                  hint={`${form.seoDescription.length} characters — aim for 150–160`}
                >
                  <Textarea
                    rows={2}
                    value={form.seoDescription}
                    onChange={(e) => setForm((f) => ({ ...f, seoDescription: e.target.value }))}
                  />
                </Field>
              </div>
            </EditorSection>

            {/* Internal */}
            <EditorSection title="Internal">
              <Field label="Internal notes" hint="Staff only — never shown on the public website.">
                <Textarea
                  rows={2}
                  value={form.internalNotes}
                  onChange={(e) => setForm((f) => ({ ...f, internalNotes: e.target.value }))}
                />
              </Field>
            </EditorSection>
          </div>

          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              className="min-h-11 bg-accent-brand text-white hover:bg-accent-deep"
              onClick={() => void handleSave()}
              disabled={saving}
            >
              {saving && <InlineSpinner />} {editing === 'new' ? 'Create motorcycle' : 'Save changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
