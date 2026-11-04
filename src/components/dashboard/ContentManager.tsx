'use client';

// Dashboard › Content — edit the public website's editable copy (announcement
// bar, hero, homepage events, showroom info, socials, about, footer note) with
// dirty tracking and a sticky save bar.

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from 'react';
import { Upload, X } from 'lucide-react';
import { toast } from 'sonner';

import { SafeImage } from '@/components/SafeImage';
import { Field, InlineSpinner, TableSkeleton } from '@/components/dashboard/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useApp } from '@/components/providers/AppProvider';
import { apiGet, apiSend, apiUpload } from '@/lib/client-api';
import { SITE_CONTENT_KEYS, type SiteContentMap } from '@/lib/types';
import { can } from '@/lib/rbac';

// ─── Local helpers ─────────────────────────────────────────────────────

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong';
}

function ContentCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-lg border border-line bg-white p-4">
      <div>
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        {description && <p className="mt-0.5 text-xs text-[#6f7578]">{description}</p>}
      </div>
      {children}
    </section>
  );
}

/** Image picker with preview, upload and paste-a-URL — used by hero & events. */
function ImageInput({
  value,
  onChange,
  disabled,
  alt,
}: {
  value: string;
  onChange: (url: string) => void;
  disabled?: boolean;
  alt: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [url, setUrl] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const res = await apiUpload<{ url: string }>('/api/admin/upload', file);
      onChange(res.url);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex flex-wrap items-start gap-3">
      {value ? (
        <SafeImage
          src={value || null}
          alt={alt}
          className="h-24 w-24 rounded-md border border-line object-cover"
        />
      ) : (
        <div className="flex h-24 w-24 items-center justify-center rounded-md border border-dashed border-line text-xs text-[#6f7578]">
          No image
        </div>
      )}
      <div className="min-w-56 flex-1 space-y-2">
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
            onClick={() => fileRef.current?.click()}
            disabled={disabled || uploading}
          >
            {uploading ? <InlineSpinner /> : <Upload className="h-4 w-4" />} Upload image
          </Button>
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-9 text-bad"
              onClick={() => onChange('')}
              disabled={disabled}
            >
              <X className="h-4 w-4" /> Remove
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="…or paste an image URL"
            aria-label="Image URL"
            disabled={disabled}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-9"
            disabled={disabled || !url.trim()}
            onClick={() => {
              onChange(url.trim());
              setUrl('');
            }}
          >
            Add
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Component ─────────────────────────────────────────────────────────

export function ContentManager() {
  const { staff } = useApp();
  const canEdit = can(staff?.role ?? '', 'content.edit');

  const [content, setContent] = useState<SiteContentMap | null>(null);
  const [draft, setDraft] = useState<SiteContentMap>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<{ content: SiteContentMap }>('/api/admin/content');
      const seeded: SiteContentMap = Object.fromEntries(
        SITE_CONTENT_KEYS.map((k) => [k, res.content?.[k] ?? '']),
      );
      setContent(seeded);
      setDraft(seeded);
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

  const dirty = content !== null && JSON.stringify(draft) !== JSON.stringify(content);

  function set(key: string, value: string) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  async function handleSave() {
    setSaving(true);
    try {
      await apiSend('/api/admin/content', 'PUT', { updates: draft });
      toast.success('Website content updated — the public site reflects it immediately');
      await load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <TableSkeleton rows={8} />;

  if (error) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-bad/30 bg-bad/5 p-3 text-sm text-bad">
        <span>{error}</span>
        <Button variant="outline" size="sm" className="min-h-9" onClick={() => void refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  if (!content) return null;

  return (
    <div className="space-y-4">
      {!canEdit && (
        <div className="rounded-lg border border-line bg-mist p-3 text-sm text-[#334650]">
          View only — managers and the owner can edit website content.
        </div>
      )}

      {/* Announcement bar */}
      <ContentCard
        title="Announcement bar"
        description="A thin banner shown above the website header — great for offers and notices."
      >
        <div className="space-y-3">
          <label className="flex items-center gap-3 text-sm font-medium text-ink">
            <Switch
              checked={draft.announcement_active === 'true'}
              onCheckedChange={(v) => set('announcement_active', v ? 'true' : 'false')}
              disabled={!canEdit}
              aria-label="Show announcement bar"
            />
            Show announcement bar
          </label>
          <Field label="Announcement text">
            <Input
              value={draft.announcement_text ?? ''}
              onChange={(e) => set('announcement_text', e.target.value)}
              disabled={!canEdit || draft.announcement_active !== 'true'}
              placeholder="e.g. Dash offer — free helmet with every 450 NK this month"
            />
          </Field>
        </div>
      </ContentCard>

      {/* Homepage hero — fallback slide when no motorcycles are published */}
      <ContentCard
        title="Homepage hero fallback"
        description="The homepage hero is a slideshow of your published motorcycles. This copy and image are shown instead only when no bikes are published."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Kicker">
            <Input
              value={draft.hero_kicker ?? ''}
              onChange={(e) => set('hero_kicker', e.target.value)}
              disabled={!canEdit}
              placeholder="e.g. CFMOTO Pokhara"
            />
          </Field>
          <Field label="Title">
            <Input
              value={draft.hero_title ?? ''}
              onChange={(e) => set('hero_title', e.target.value)}
              disabled={!canEdit}
            />
          </Field>
          <Field label="Subtitle" className="sm:col-span-2">
            <Textarea
              rows={2}
              value={draft.hero_subtitle ?? ''}
              onChange={(e) => set('hero_subtitle', e.target.value)}
              disabled={!canEdit}
            />
          </Field>
          <Field label="Fallback image" className="sm:col-span-2">
            <ImageInput
              value={draft.hero_image ?? ''}
              onChange={(url) => set('hero_image', url)}
              disabled={!canEdit}
              alt="Homepage hero fallback"
            />
          </Field>
        </div>
      </ContentCard>

      {/* Homepage events */}
      <ContentCard
        title="Homepage events"
        description="Up to three event cards shown above the featured motorcycle on the homepage. Leave the title empty to hide a slot."
      >
        <div className="space-y-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="rounded-lg border border-line p-4">
              <p className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-[#6f7578]">
                Event slot {n}
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Title">
                  <Input
                    value={draft[`event${n}_title`] ?? ''}
                    onChange={(e) => set(`event${n}_title`, e.target.value)}
                    disabled={!canEdit}
                    placeholder="e.g. Dashain ride fest"
                  />
                </Field>
                <Field label="Date">
                  <Input
                    value={draft[`event${n}_date`] ?? ''}
                    onChange={(e) => set(`event${n}_date`, e.target.value)}
                    disabled={!canEdit}
                    placeholder="e.g. 12–14 October"
                  />
                </Field>
                <Field label="Location">
                  <Input
                    value={draft[`event${n}_location`] ?? ''}
                    onChange={(e) => set(`event${n}_location`, e.target.value)}
                    disabled={!canEdit}
                    placeholder="e.g. Buddha Chowk showroom"
                  />
                </Field>
                <Field label="Short description" className="sm:col-span-2">
                  <Textarea
                    rows={2}
                    value={draft[`event${n}_text`] ?? ''}
                    onChange={(e) => set(`event${n}_text`, e.target.value)}
                    disabled={!canEdit}
                  />
                </Field>
                <Field label="Image" className="sm:col-span-2">
                  <ImageInput
                    value={draft[`event${n}_image`] ?? ''}
                    onChange={(url) => set(`event${n}_image`, url)}
                    disabled={!canEdit}
                    alt={`Event ${n}`}
                  />
                </Field>
              </div>
            </div>
          ))}
        </div>
      </ContentCard>

      {/* Showroom information */}
      <ContentCard
        title="Showroom information"
        description="Contact details used across the website and in the footer."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Showroom name">
            <Input
              value={draft.showroom_name ?? ''}
              onChange={(e) => set('showroom_name', e.target.value)}
              disabled={!canEdit}
            />
          </Field>
          <Field label="Address">
            <Input
              value={draft.showroom_address ?? ''}
              onChange={(e) => set('showroom_address', e.target.value)}
              disabled={!canEdit}
            />
          </Field>
          <Field label="Phone">
            <Input
              value={draft.showroom_phone ?? ''}
              onChange={(e) => set('showroom_phone', e.target.value)}
              disabled={!canEdit}
              className="font-mono"
            />
          </Field>
          <Field
            label="WhatsApp"
            hint="WhatsApp number in international digits, e.g. 9779846012345"
          >
            <Input
              value={draft.showroom_whatsapp ?? ''}
              onChange={(e) => set('showroom_whatsapp', e.target.value)}
              disabled={!canEdit}
              className="font-mono"
            />
          </Field>
          <Field label="Email">
            <Input
              type="email"
              value={draft.showroom_email ?? ''}
              onChange={(e) => set('showroom_email', e.target.value)}
              disabled={!canEdit}
            />
          </Field>
          <Field label="Opening hours">
            <Input
              value={draft.showroom_hours ?? ''}
              onChange={(e) => set('showroom_hours', e.target.value)}
              disabled={!canEdit}
            />
          </Field>
          <Field label="Map URL" className="sm:col-span-2" hint="Google Maps link used by the 'Get directions' button.">
            <Input
              value={draft.showroom_map_url ?? ''}
              onChange={(e) => set('showroom_map_url', e.target.value)}
              disabled={!canEdit}
            />
          </Field>
        </div>
      </ContentCard>

      {/* Social links */}
      <ContentCard title="Social links" description="Shown in the website footer.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Facebook URL">
            <Input
              value={draft.social_facebook ?? ''}
              onChange={(e) => set('social_facebook', e.target.value)}
              disabled={!canEdit}
              placeholder="https://facebook.com/…"
            />
          </Field>
          <Field label="Instagram URL">
            <Input
              value={draft.social_instagram ?? ''}
              onChange={(e) => set('social_instagram', e.target.value)}
              disabled={!canEdit}
              placeholder="https://instagram.com/…"
            />
          </Field>
        </div>
      </ContentCard>

      {/* About page */}
      <ContentCard title="About page" description="The story shown on the website's About page.">
        <div className="space-y-4">
          <Field label="Title">
            <Input
              value={draft.about_title ?? ''}
              onChange={(e) => set('about_title', e.target.value)}
              disabled={!canEdit}
            />
          </Field>
          <Field label="Text" hint="Separate paragraphs with a blank line.">
            <Textarea
              rows={6}
              value={draft.about_text ?? ''}
              onChange={(e) => set('about_text', e.target.value)}
              disabled={!canEdit}
            />
          </Field>
        </div>
      </ContentCard>

      {/* After sales page */}
      <ContentCard
        title="After sales page"
        description="The website's After Sales page: hero, photo tiles, warranty band and service booking. Leave a tile title empty to hide that tile."
      >
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Hero kicker">
              <Input
                value={draft.aftersales_kicker ?? ''}
                onChange={(e) => set('aftersales_kicker', e.target.value)}
                disabled={!canEdit}
                placeholder="e.g. Workshop · Warranty · Genuine parts"
              />
            </Field>
            <Field label="Hero title">
              <Input
                value={draft.aftersales_title ?? ''}
                onChange={(e) => set('aftersales_title', e.target.value)}
                disabled={!canEdit}
              />
            </Field>
            <Field label="Hero intro" className="sm:col-span-2">
              <Textarea
                rows={2}
                value={draft.aftersales_text ?? ''}
                onChange={(e) => set('aftersales_text', e.target.value)}
                disabled={!canEdit}
              />
            </Field>
            <Field label="Hero image" className="sm:col-span-2">
              <ImageInput
                value={draft.aftersales_image ?? ''}
                onChange={(url) => set('aftersales_image', url)}
                disabled={!canEdit}
                alt="After sales"
              />
            </Field>
          </div>

          <div className="space-y-4">
            <p className="text-xs text-[#6f7578]">
              Photo tiles shown in rows of 4 / 3 / 3 below the hero. Each tile links to an
              internal page (models, accessories, parts, test-ride, contact, about) or a full
              https URL — or use #service-booking to scroll to the booking desk.
            </p>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <div key={n} className="rounded-lg border border-line p-4">
                <p className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-[#6f7578]">
                  Tile slot {n}
                  {n <= 4 ? ' · top row' : n <= 7 ? ' · middle row' : ' · bottom row'}
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Title">
                    <Input
                      value={draft[`aftersales_service${n}_title`] ?? ''}
                      onChange={(e) => set(`aftersales_service${n}_title`, e.target.value)}
                      disabled={!canEdit}
                      placeholder="e.g. Periodic maintenance"
                    />
                  </Field>
                  <Field label="Link">
                    <Input
                      value={draft[`aftersales_service${n}_link`] ?? ''}
                      onChange={(e) => set(`aftersales_service${n}_link`, e.target.value)}
                      disabled={!canEdit}
                      placeholder="e.g. parts · test-ride · #service-booking · https://…"
                    />
                  </Field>
                  <Field label="Short description" className="sm:col-span-2">
                    <Textarea
                      rows={2}
                      value={draft[`aftersales_service${n}_text`] ?? ''}
                      onChange={(e) => set(`aftersales_service${n}_text`, e.target.value)}
                      disabled={!canEdit}
                    />
                  </Field>
                  <Field label="Image" className="sm:col-span-2">
                    <ImageInput
                      value={draft[`aftersales_service${n}_image`] ?? ''}
                      onChange={(url) => set(`aftersales_service${n}_image`, url)}
                      disabled={!canEdit}
                      alt={`After sales tile ${n}`}
                    />
                  </Field>
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Warranty band title">
              <Input
                value={draft.aftersales_warranty_title ?? ''}
                onChange={(e) => set('aftersales_warranty_title', e.target.value)}
                disabled={!canEdit}
              />
            </Field>
            <Field label="Workshop hours" hint="Shown on the After Sales page; falls back to opening hours.">
              <Input
                value={draft.workshop_hours ?? ''}
                onChange={(e) => set('workshop_hours', e.target.value)}
                disabled={!canEdit}
                placeholder="e.g. Sun–Fri 10:00–18:00 · Walk-ins welcome"
              />
            </Field>
            <Field label="Warranty band text" className="sm:col-span-2">
              <Textarea
                rows={2}
                value={draft.aftersales_warranty_text ?? ''}
                onChange={(e) => set('aftersales_warranty_text', e.target.value)}
                disabled={!canEdit}
              />
            </Field>
            <Field label="Booking section title">
              <Input
                value={draft.aftersales_booking_title ?? ''}
                onChange={(e) => set('aftersales_booking_title', e.target.value)}
                disabled={!canEdit}
              />
            </Field>
            <Field label="Booking section text" className="sm:col-span-2">
              <Textarea
                rows={2}
                value={draft.aftersales_booking_text ?? ''}
                onChange={(e) => set('aftersales_booking_text', e.target.value)}
                disabled={!canEdit}
              />
            </Field>
          </div>
        </div>
      </ContentCard>

      {/* After sales — Support FAQ */}
      <ContentCard
        title="After sales — Support FAQ"
        description="Questions shown in the Support section of the After Sales page. Group them by typing the same category name — categories appear in the order first used. A slot with an empty question is hidden."
      >
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Support heading">
              <Input
                value={draft.aftersales_support_title ?? ''}
                onChange={(e) => set('aftersales_support_title', e.target.value)}
                disabled={!canEdit}
                placeholder="e.g. Support"
              />
            </Field>
            <Field label="Support intro" className="sm:col-span-2">
              <Textarea
                rows={2}
                value={draft.aftersales_support_text ?? ''}
                onChange={(e) => set('aftersales_support_text', e.target.value)}
                disabled={!canEdit}
              />
            </Field>
          </div>

          <div className="space-y-4">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => (
              <div key={n} className="rounded-lg border border-line p-4">
                <p className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-[#6f7578]">
                  Question slot {n}
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Category">
                    <Input
                      value={draft[`aftersales_faq${n}_category`] ?? ''}
                      onChange={(e) => set(`aftersales_faq${n}_category`, e.target.value)}
                      disabled={!canEdit}
                      placeholder="e.g. Motorcycles"
                    />
                  </Field>
                  <Field label="Question">
                    <Input
                      value={draft[`aftersales_faq${n}_question`] ?? ''}
                      onChange={(e) => set(`aftersales_faq${n}_question`, e.target.value)}
                      disabled={!canEdit}
                    />
                  </Field>
                  <Field label="Answer" className="sm:col-span-2">
                    <Textarea
                      rows={3}
                      value={draft[`aftersales_faq${n}_answer`] ?? ''}
                      onChange={(e) => set(`aftersales_faq${n}_answer`, e.target.value)}
                      disabled={!canEdit}
                    />
                  </Field>
                </div>
              </div>
            ))}
          </div>
        </div>
      </ContentCard>

      {/* Footer */}
      <ContentCard title="Footer" description="Small print shown at the bottom of every page.">
        <Field label="Footer note" hint="Shown small in the website footer (pricing disclaimer).">
          <Textarea
            rows={2}
            value={draft.footer_note ?? ''}
            onChange={(e) => set('footer_note', e.target.value)}
            disabled={!canEdit}
          />
        </Field>
      </ContentCard>

      {/* Sticky save bar */}
      {dirty && (
        <div className="sticky bottom-4 z-10 mt-6">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-white p-3 shadow-lg">
            <p className="text-sm font-medium text-ink">Unsaved changes</p>
            <Button
              className="min-h-11 bg-accent-brand text-white hover:bg-accent-deep"
              onClick={() => void handleSave()}
              disabled={!dirty || !canEdit || saving}
            >
              {saving && <InlineSpinner />} Save changes
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
