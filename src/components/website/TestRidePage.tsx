'use client';

// Test ride booking page. Books a ride against a specific stock UNIT from the
// Spring backend:
//   POST /api/public/test-rides
//   { customerName, customerPhone, customerEmail?, motorcycleId (UNIT UUID),
//     scheduledAt (ISO instant, Nepal offset), durationMinutes?, notes? }
// The motorcycle select is grouped by model (optgroup) and can be prefilled
// from a model detail page via `prefillUnitId`.

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Clock,
  Hourglass,
  MapPin,
  Navigation,
  Phone,
  Route,
  TriangleAlert,
} from 'lucide-react';
import { publicService, websiteService } from '@/lib/backend/services';
import { ApiError } from '@/lib/backend/client';
import type { PublicMotorcycleCard, PublicWebsiteSettings } from '@/lib/backend/types';
import { formatDate, isValidNepalPhone, todayIso } from '@/lib/format';
import { showroomMapUrl, showroomPhoneHref } from '@/lib/site-identity';
import { PAGE_SEO, setMetaDescription } from '@/lib/seo';
import { useApp } from '@/components/providers/AppProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { Reveal } from '@/components/website/Reveal';

const DURATIONS = [30, 45, 60, 90] as const;

const SELECT_CLASS =
  'h-11 w-full rounded-md border border-input bg-white px-3 text-sm text-ink shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20';

interface BookingSuccess {
  name: string;
  phone: string;
  unitLabel: string;
  dateIso: string;
  time: string;
  duration: number;
}

/** Group published AVAILABLE listings by model for the optgroup'd unit select. */
function groupByModel(units: PublicMotorcycleCard[]): [string, PublicMotorcycleCard[]][] {
  const map = new Map<string, PublicMotorcycleCard[]>();
  for (const u of units) {
    const key = `${u.brand ?? 'CFMoto'} ${u.model ?? ''}`.trim();
    const arr = map.get(key) ?? [];
    arr.push(u);
    map.set(key, arr);
  }
  return [...map.entries()];
}

export function TestRidePage({
  prefillUnitId,
  settings,
}: {
  prefillUnitId?: string;
  settings: PublicWebsiteSettings | null;
}) {
  const { navigate } = useApp();
  const phoneHref = showroomPhoneHref(settings?.phone);
  const mapUrl = showroomMapUrl(settings?.address);
  const [units, setUnits] = useState<PublicMotorcycleCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  const [unitId, setUnitId] = useState('');
  const [date, setDate] = useState(() => todayIso());
  const [time, setTime] = useState('10:00');
  const [duration, setDuration] = useState<string>('45');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<BookingSuccess | null>(null);

  useEffect(() => {
    document.title = PAGE_SEO['test-ride'].title;
    setMetaDescription(PAGE_SEO['test-ride'].description);
  }, []);

  // Load available units; honour the prefilled UNIT id only if it exists.
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setLoadError(null);
    (async () => {
      try {
        const list = await websiteService.motorcycles();
        if (!alive) return;
        // All published models are available for test rides.
        setUnits(list);
        if (prefillUnitId && list.some((u) => u.id === prefillUnitId)) {
          setUnitId((prev) => prev || prefillUnitId);
        }
      } catch (err) {
        if (!alive) return;
        setLoadError(
          err instanceof ApiError || err instanceof Error
            ? err.message
            : 'Failed to load the motorcycle list.',
        );
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [prefillUnitId, retry]);

  const groups = useMemo(() => groupByModel(units), [units]);

  function validate(): Record<string, string> {
    const errs: Record<string, string> = {};
    if (!unitId) errs.unitId = 'Please choose a motorcycle.';
    if (!name.trim()) errs.name = 'Please enter your full name.';
    if (!isValidNepalPhone(phone)) {
      errs.phone = 'Enter a valid Nepali phone number, e.g. +977 98X XXXX XXXX.';
    }
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) {
      errs.email = 'Enter a valid email address, or leave this empty.';
    }
    if (!date) {
      errs.date = 'Please pick a date.';
    } else if (date < todayIso()) {
      errs.date = 'Please pick today or a future date.';
    }
    if (!time) errs.time = 'Please pick a start time.';
    return errs;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setSubmitting(true);
    try {
      // Combine date + time into an ISO instant at the Nepal offset (UTC+5:45).
      const scheduledAt = new Date(`${date}T${time}:00+05:45`).toISOString();
      const chosen = units.find((u) => u.id === unitId);
      await publicService.createTestRide({
        customerName: name.trim(),
        customerPhone: phone.trim(),
        ...(email.trim() ? { customerEmail: email.trim() } : {}),
        motorcycleId: unitId,
        scheduledAt,
        durationMinutes: Number(duration),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      setSuccess({
        name: name.trim(),
        phone: phone.trim(),
        unitLabel: chosen
          ? `${chosen.brand ?? 'CFMoto'} ${chosen.model ?? ''}`.trim()
          : chosenLabel(units, unitId),
        dateIso: scheduledAt,
        time,
        duration: Number(duration),
      });
    } catch (err) {
      setFormError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Something went wrong. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  function resetForAnother() {
    setSuccess(null);
    setErrors({});
    setFormError(null);
    setNotes('');
    setDate(todayIso());
    setTime('10:00');
    setDuration('45');
    // Keep unitId, name, phone, email — riders often book a second machine.
  }

  const selectedUnit = units.find((u) => u.id === unitId) ?? null;

  return (
    <div className="bg-mist">
      {/* ── Pale-sky hero band ──────────────────────────────────────────── */}
      <section className="border-b border-line bg-white text-ink">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-24">
          <Reveal>
            <p className="flex items-center gap-3 font-mono text-xs tracking-[0.35em] text-accent-strong uppercase">
              <span className="h-px w-8 bg-accent-brand" aria-hidden />
              Book a test ride
            </p>
            <h1 className="mt-4 font-serif text-4xl font-bold tracking-tight md:text-6xl">
              Feel it on the road.
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-relaxed text-ink/65 md:text-base">
              Pick any unit from our floor, choose a slot, and ride it the way you would at home —
              with a showroom escort around Pokhara. We confirm every booking by phone.
            </p>
          </Reveal>
        </div>
      </section>

      {/* ── SEO content — crawlable text for test ride searches ────────────── */}
      <section className="border-b border-line bg-mist">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 md:px-6 md:py-10">
          <div className="grid gap-6 text-sm leading-relaxed text-ink/70 sm:grid-cols-3">
            <div>
              <h2 className="mb-1.5 font-semibold text-ink">Book a CFMOTO Test Ride in Pokhara</h2>
              <p>
                Himalayan Auto Nexus offers free CFMOTO test rides at our showroom on Buddha Chowk,
                Pokhara. Choose any available unit from the CFMOTO Nepal lineup, pick a date and
                time, and ride with a showroom escort around Pokhara.
              </p>
            </div>
            <div>
              <h2 className="mb-1.5 font-semibold text-ink">CFMOTO Test Ride Nepal — What to Expect</h2>
              <p>
                Bring your riding licence. We confirm every booking by phone before you arrive.
                Test rides are available on all CFMOTO motorcycle models currently in stock at the
                Himalayan Auto Nexus showroom, Gandaki Province.
              </p>
            </div>
            <div>
              <h2 className="mb-1.5 font-semibold text-ink">CFMOTO Showroom Near Me — Pokhara</h2>
              <p>
                Located at Buddha Chowk, Pokhara — the Himalayan Auto Nexus CFMOTO showroom is the
                closest authorized CFMOTO dealer in Gandaki Province. Call{' '}
                <a href="tel:+97761540788" className="font-medium text-accent-strong hover:underline">
                  +977-61-540788
                </a>{' '}
                to arrange a test ride today.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Booking area — light ──────────────────────────────────────────── */}
      <section className="py-14 md:py-20">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          {loading ? (
            <TestRideSkeleton />
          ) : loadError ? (
            <div className="mx-auto flex max-w-md flex-col items-center rounded-xl border border-line bg-white px-6 py-14 text-center">
              <TriangleAlert className="h-8 w-8 text-warn" aria-hidden />
              <h2 className="mt-3 font-serif text-xl font-semibold text-ink">
                We couldn&apos;t load the motorcycle list
              </h2>
              <p className="mt-1 text-sm text-[#687780]">{loadError} — please try again.</p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <Button
                  onClick={() => setRetry((r) => r + 1)}
                  className="min-h-11 bg-accent-brand px-6 text-ink hover:bg-accent-deep"
                >
                  Try again
                </Button>
                {settings?.phone ? <a
                  href={phoneHref ?? undefined}
                  className="inline-flex min-h-11 items-center gap-2 rounded-md border border-line bg-white px-5 text-sm font-medium text-ink transition-colors hover:bg-mist"
                >
                  <Phone className="h-4 w-4" aria-hidden /> {settings.phone}
                </a> : null}
              </div>
            </div>
          ) : units.length === 0 ? (
            <div className="mx-auto flex max-w-md flex-col items-center rounded-xl border border-line bg-white px-6 py-14 text-center">
              <Hourglass className="h-8 w-8 text-warn" aria-hidden />
              <h2 className="mt-3 font-serif text-xl font-semibold text-ink">
                No motorcycles are listed as available right now
              </h2>
              <p className="mt-1 text-sm text-[#687780]">
                Check back later or contact the showroom for availability.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                {settings?.phone ? <Button asChild className="min-h-11 bg-accent-brand px-6 text-ink hover:bg-accent-deep">
                  <a href={phoneHref ?? undefined}><Phone className="h-4 w-4" aria-hidden /> {settings.phone}</a>
                </Button> : null}
                <Button variant="outline" className="min-h-11" onClick={() => navigate({ page: 'motorcycles' })}>
                  Browse the lineup
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid gap-8 lg:grid-cols-3">
              {/* ── Form ────────────────────────────────────────────────── */}
              <div className="rounded-xl border border-line bg-white p-6 md:p-8 lg:col-span-2">
                {success ? (
                  <div role="status" className="flex flex-col items-stretch gap-5">
                    <div className="flex items-start gap-4 rounded-xl bg-accent-wash p-6 text-ink ring-1 ring-accent-brand">
                      <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-ok" aria-hidden />
                      <div>
                        <h2 className="font-serif text-xl font-semibold md:text-2xl">
                          Ride booked — see you at Buddha Chowk.
                        </h2>
                        <p className="mt-1 text-sm text-ink/70">
                          We&apos;ll call {success.phone} during showroom hours to confirm your slot.
                        </p>
                      </div>
                    </div>
                    <dl className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-mist text-sm">
                      <SummaryRow label="Rider" value={success.name} />
                      <SummaryRow label="Phone" value={success.phone} mono />
                      <SummaryRow label="Motorcycle" value={success.unitLabel} />
                      <SummaryRow label="Date" value={formatDate(success.dateIso)} mono />
                      <SummaryRow label="Start time" value={`${success.time} (NPT)`} mono />
                      <SummaryRow label="Duration" value={`${success.duration} minutes`} mono />
                    </dl>
                    <div className="flex flex-wrap gap-3">
                      <Button
                        onClick={resetForAnother}
                        className="min-h-11 bg-accent-brand px-6 text-ink hover:bg-accent-deep"
                      >
                        Book another ride
                      </Button>
                      {mapUrl ? <Button asChild variant="outline" className="min-h-11">
                        <a href={mapUrl} target="_blank" rel="noreferrer">
                          <Navigation className="h-4 w-4" aria-hidden /> Showroom directions
                        </a>
                      </Button> : null}
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} noValidate className="space-y-5">
                    <div className="grid gap-5 sm:grid-cols-2">
                      {/* Unit — grouped by model, one option per stock unit */}
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="tr-unit">
                          Motorcycle <span className="text-bad" aria-hidden>*</span>
                        </Label>
                        <select
                          id="tr-unit"
                          name="motorcycleId"
                          value={unitId}
                          onChange={(e) => setUnitId(e.target.value)}
                          aria-required="true"
                          aria-invalid={Boolean(errors.unitId)}
                          className={SELECT_CLASS}
                        >
                          <option value="" disabled>
                            Choose a motorcycle
                          </option>
                          {groups.map(([modelName, modelUnits]) => (
                            <optgroup key={modelName} label={modelName}>
                              {modelUnits.map((u) => (
                                <option key={u.id} value={u.id}>
                                  {u.model ?? 'CFMoto'}
                                  {u.variants.length > 0
                                    ? ` — ${u.variants.map((v) => v.color ?? v.name).join(' / ')}`
                                    : ''}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                        {errors.unitId ? (
                          <p className="text-sm text-bad">{errors.unitId}</p>
                        ) : selectedUnit ? (
                          <p className="text-xs text-[#687780]">
                            {selectedUnit.year ? `MY${selectedUnit.year} · ` : ''}{selectedUnit.variants.length} variant{selectedUnit.variants.length === 1 ? '' : 's'} available
                          </p>
                        ) : null}
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="tr-date">
                          Date <span className="text-bad" aria-hidden>*</span>
                        </Label>
                        <Input
                          id="tr-date"
                          name="date"
                          type="date"
                          min={todayIso()}
                          value={date}
                          onChange={(e) => setDate(e.target.value)}
                          aria-required="true"
                          aria-invalid={Boolean(errors.date)}
                          className="min-h-11"
                        />
                        {errors.date ? <p className="text-sm text-bad">{errors.date}</p> : null}
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="tr-time">
                          Start time <span className="text-bad" aria-hidden>*</span>
                        </Label>
                        <Input
                          id="tr-time"
                          name="time"
                          type="time"
                          step={900}
                          value={time}
                          onChange={(e) => setTime(e.target.value)}
                          aria-required="true"
                          aria-invalid={Boolean(errors.time)}
                          className="min-h-11"
                        />
                        {errors.time ? (
                          <p className="text-sm text-bad">{errors.time}</p>
                        ) : (
                          <p className="text-xs text-[#687780]">Nepal time (UTC+5:45).</p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="tr-duration">Duration</Label>
                        <select
                          id="tr-duration"
                          name="duration"
                          value={duration}
                          onChange={(e) => setDuration(e.target.value)}
                          className={SELECT_CLASS}
                        >
                          {DURATIONS.map((d) => (
                            <option key={d} value={d}>
                              {d} minutes
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="tr-name">
                          Full name <span className="text-bad" aria-hidden>*</span>
                        </Label>
                        <Input
                          id="tr-name"
                          name="name"
                          autoComplete="name"
                          placeholder="Your full name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          aria-required="true"
                          aria-invalid={Boolean(errors.name)}
                          className="min-h-11"
                        />
                        {errors.name ? <p className="text-sm text-bad">{errors.name}</p> : null}
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="tr-phone">
                          Phone <span className="text-bad" aria-hidden>*</span>
                        </Label>
                        <Input
                          id="tr-phone"
                          name="phone"
                          type="tel"
                          autoComplete="tel"
                          placeholder="+977 98X XXXX XXXX"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          aria-required="true"
                          aria-invalid={Boolean(errors.phone)}
                          className="min-h-11"
                        />
                        {errors.phone ? (
                          <p className="text-sm text-bad">{errors.phone}</p>
                        ) : (
                          <p className="text-xs text-[#687780]">We call to confirm your slot.</p>
                        )}
                      </div>

                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="tr-email">
                          Email <span className="text-xs font-normal text-[#687780]">(optional)</span>
                        </Label>
                        <Input
                          id="tr-email"
                          name="email"
                          type="email"
                          autoComplete="email"
                          placeholder="you@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          aria-invalid={Boolean(errors.email)}
                          className="min-h-11"
                        />
                        {errors.email ? <p className="text-sm text-bad">{errors.email}</p> : null}
                      </div>

                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="tr-notes">
                          Notes <span className="text-xs font-normal text-[#687780]">(optional)</span>
                        </Label>
                        <Textarea
                          id="tr-notes"
                          name="notes"
                          rows={4}
                          placeholder="Anything we should know? Experience level, preferred route…"
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                        />
                      </div>
                    </div>

                    {formError ? (
                      <p
                        role="alert"
                        className="flex items-start gap-2 rounded-md border border-bad/30 bg-bad/5 px-3 py-2 text-sm text-bad"
                      >
                        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                        {formError}
                      </p>
                    ) : null}

                    <Button
                      type="submit"
                      disabled={submitting}
                      className="min-h-11 bg-accent-brand px-8 font-mono text-xs font-bold tracking-[0.2em] text-ink uppercase hover:bg-accent-deep"
                    >
                      {submitting ? <CalendarDays className="h-4 w-4 animate-spin" aria-hidden /> : null}
                      {submitting ? 'Booking…' : 'Book my test ride'}
                    </Button>
                  </form>
                )}
              </div>

              {/* ── Sidebar — dark ink card ───────────────────────────────── */}
              <aside className="space-y-6">
                <Reveal className="h-full">
                  <div className="rounded-xl border border-accent-brand/50 bg-accent-wash p-6 text-ink shadow-sm md:p-7">
                    <h2 className="font-serif text-xl font-semibold">What to expect</h2>
                    <ul className="mt-5 space-y-4 text-sm text-ink/75">
                      <li className="flex gap-3">
                        <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" aria-hidden />
                        <span>Bring your riding licence — we check it before you head out.</span>
                      </li>
                      <li className="flex gap-3">
                        <Route className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" aria-hidden />
                        <span>Ride with a showroom escort on roads around Pokhara.</span>
                      </li>
                      <li className="flex gap-3">
                        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" aria-hidden />
                        <span>Plan for 30–90 minutes, depending on the route you pick.</span>
                      </li>
                    </ul>

                    <div className="mt-7 space-y-4 border-t border-ink/10 pt-6 text-sm">
                      {settings?.address ? <p className="flex gap-3 text-ink/75">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" aria-hidden />
                        <span>
                          <span className="block text-[10px] tracking-[0.25em] text-ink/65 uppercase">
                            Showroom
                          </span>
                          {settings.address}
                        </span>
                      </p> : null}
                      {settings?.phone ? <a
                        href={phoneHref ?? undefined}
                        className="flex gap-3 text-ink/75 transition-colors hover:text-accent-strong"
                      >
                        <Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" aria-hidden />
                        <span>
                          <span className="block text-[10px] tracking-[0.25em] text-ink/65 uppercase">
                            Reservations
                          </span>
                          <span className="font-mono">{settings.phone}</span>
                        </span>
                      </a> : null}
                    </div>

                    {mapUrl ? <a
                      href={mapUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-6 inline-flex min-h-10 w-full items-center justify-center gap-2 border border-ink/25 bg-white font-mono text-[11px] font-bold tracking-[0.2em] text-ink uppercase transition-colors hover:bg-white/70"
                    >
                      <Navigation className="h-4 w-4" aria-hidden />
                      Open in maps
                    </a> : null}
                  </div>
                </Reveal>
              </aside>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function SummaryRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-5 py-3">
      <dt className="text-[#687780]">{label}</dt>
      <dd className={cn('text-right font-medium text-ink', mono && 'font-mono')}>{value}</dd>
    </div>
  );
}

function TestRideSkeleton() {
  return (
    <div aria-hidden className="grid gap-8 lg:grid-cols-3">
      <div className="space-y-5 rounded-xl border border-line bg-white p-6 md:p-8 lg:col-span-2">
        <div className="grid gap-5 sm:grid-cols-2">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-16 rounded-md" />
          ))}
        </div>
        <Skeleton className="h-24 rounded-md" />
        <Skeleton className="h-11 w-48 rounded-md" />
      </div>
      <Skeleton className="h-[28rem] rounded-xl" />
    </div>
  );
}

/** Fallback label if the chosen model vanished from the list between submit and render. */
function chosenLabel(units: PublicMotorcycleCard[], id: string): string {
  const u = units.find((x) => x.id === id);
  return u ? `${u.brand ?? 'CFMoto'} ${u.model ?? ''}`.trim() : 'Selected motorcycle';
}
