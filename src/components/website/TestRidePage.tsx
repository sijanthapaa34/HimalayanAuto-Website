'use client';

// Test ride booking page: validated request form (prefilled from a bike detail
// page) plus a "what to bring" / hours / quick-contact sidebar.

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  Clock,
  Footprints,
  HardHat,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  TriangleAlert,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiGet, apiSend } from '@/lib/client-api';
import type { PublicMotorcycle, SiteContentMap } from '@/lib/types';
import { formatDate, formatNpr, isValidNepalPhone, todayIso } from '@/lib/format';
import { useApp } from '@/components/providers/AppProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';

interface BookingSuccess {
  name: string;
  phone: string;
  bikeLabel: string;
  date: string;
}

export function TestRidePage({
  prefillSlug,
  content,
}: {
  prefillSlug?: string;
  content: SiteContentMap;
}) {
  const { navigate } = useApp();
  const [bikes, setBikes] = useState<PublicMotorcycle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [slug, setSlug] = useState('');
  const [date, setDate] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<BookingSuccess | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<{ motorcycles: PublicMotorcycle[] }>('/api/public/motorcycles');
      const list = res.motorcycles ?? [];
      setBikes(list);
      if (prefillSlug && list.some((b) => b.slug === prefillSlug)) {
        setSlug((prev) => prev || prefillSlug);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load motorcycles.');
    } finally {
      setLoading(false);
    }
  }, [prefillSlug]);

  useEffect(() => {
    void load();
  }, [load]);

  function validate(): Record<string, string> {
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'Please enter your full name.';
    if (!isValidNepalPhone(phone)) {
      errs.phone = 'Enter a valid Nepali phone number, e.g. +977 98X XXXX XXXX.';
    }
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) {
      errs.email = 'Enter a valid email address, or leave this empty.';
    }
    if (!slug) errs.slug = 'Please choose a motorcycle.';
    if (!date) {
      errs.date = 'Please pick a preferred date.';
    } else if (date < todayIso()) {
      errs.date = 'Please pick today or a future date.';
    }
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
      await apiSend('/api/public/test-rides', 'POST', {
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        motorcycleSlug: slug,
        preferredDate: date,
        message: message.trim() || undefined,
      });
      const bike = bikes.find((b) => b.slug === slug);
      setSuccess({
        name: name.trim(),
        phone: phone.trim(),
        bikeLabel: bike ? `${bike.brand} ${bike.name}` : slug,
        date,
      });
      toast.success('Test ride request received!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Something went wrong. Please try again.';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setName('');
    setPhone('');
    setEmail('');
    setSlug('');
    setDate('');
    setMessage('');
    setErrors({});
    setFormError(null);
    setSuccess(null);
  }

  return (
    <section className="py-14 md:py-20">
      <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-accent-brand">Book a ride</p>
        <h1 className="mt-2 font-serif text-3xl font-bold text-ink md:text-4xl">Book a test ride</h1>
        <p className="mt-3 max-w-2xl text-sm text-[#6f7578] md:text-base">
          Pick a bike and a date — we&apos;ll confirm your slot by phone within working hours.
        </p>

        {loading ? (
          <TestRideSkeleton />
        ) : error ? (
          <div className="mt-10 flex flex-col items-center rounded-lg border border-line bg-mist px-6 py-14 text-center">
            <TriangleAlert className="h-8 w-8 text-warn" aria-hidden />
            <h2 className="mt-3 font-serif text-xl font-semibold text-ink">We couldn&apos;t load the bike list</h2>
            <p className="mt-1 text-sm text-[#6f7578]">{error} — please try again.</p>
            <Button
              onClick={() => void load()}
              className="mt-5 min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep"
            >
              Try again
            </Button>
          </div>
        ) : (
          <div className="mt-10 grid gap-8 lg:grid-cols-3">
            {/* Form card */}
            <div className="rounded-lg border border-line bg-white p-6 md:p-8 lg:col-span-2">
              {success ? (
                <div role="status" className="flex flex-col items-start gap-4">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#46875c]/10">
                    <CheckCircle2 className="h-6 w-6 text-[#46875c]" aria-hidden />
                  </span>
                  <div>
                    <h2 className="font-serif text-2xl font-bold text-ink">Test ride request received!</h2>
                    <p className="mt-1 text-sm text-[#6f7578]">
                      Our team will call you shortly to confirm your slot.
                    </p>
                  </div>
                  <dl className="w-full space-y-2 rounded-lg bg-mist p-4 text-sm">
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#6f7578]">Rider</dt>
                      <dd className="text-right font-medium text-ink">{success.name}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#6f7578]">Phone</dt>
                      <dd className="text-right font-mono text-ink">{success.phone}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#6f7578]">Motorcycle</dt>
                      <dd className="text-right font-medium text-ink">{success.bikeLabel}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#6f7578]">Preferred date</dt>
                      <dd className="text-right font-mono text-ink">{formatDate(success.date)}</dd>
                    </div>
                  </dl>
                  <Button variant="outline" className="min-h-11" onClick={reset}>
                    Book another
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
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
                        <p className="text-xs text-[#6f7578]">We call to confirm your slot.</p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="tr-email">
                      Email <span className="text-xs font-normal text-[#6f7578]">(optional)</span>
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

                  <div className="space-y-1.5">
                    <Label htmlFor="tr-bike">
                      Motorcycle <span className="text-bad" aria-hidden>*</span>
                    </Label>
                    <Select value={slug} onValueChange={(v) => setSlug(v)}>
                      <SelectTrigger id="tr-bike" aria-label="Choose a motorcycle" className="min-h-11 w-full">
                        <SelectValue placeholder={bikes.length > 0 ? 'Choose a motorcycle' : 'No motorcycles listed'} />
                      </SelectTrigger>
                      <SelectContent>
                        {bikes.map((b) => (
                          <SelectItem key={b.slug} value={b.slug}>
                            {`${b.brand} ${b.name} — ${formatNpr(b.priceNpr)}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors.slug ? <p className="text-sm text-bad">{errors.slug}</p> : null}
                    {bikes.length === 0 ? (
                      <p className="text-sm text-[#6f7578]">
                        No motorcycles are listed right now — please call us to arrange a ride.
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="tr-date">
                      Preferred date <span className="text-bad" aria-hidden>*</span>
                    </Label>
                    <Input
                      id="tr-date"
                      name="preferredDate"
                      type="date"
                      min={todayIso()}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      aria-required="true"
                      aria-invalid={Boolean(errors.date)}
                      className="min-h-11 sm:w-56"
                    />
                    {errors.date ? <p className="text-sm text-bad">{errors.date}</p> : null}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="tr-message">
                      Message <span className="text-xs font-normal text-[#6f7578]">(optional)</span>
                    </Label>
                    <Textarea
                      id="tr-message"
                      name="message"
                      rows={4}
                      placeholder="Anything we should know? Preferred time, experience level…"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                    />
                  </div>

                  {formError ? (
                    <p
                      role="alert"
                      className="flex items-start gap-2 rounded-md border border-[#92453e]/30 bg-[#92453e]/5 px-3 py-2 text-sm text-[#7a3a35]"
                    >
                      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                      {formError}
                    </p>
                  ) : null}

                  <Button
                    type="submit"
                    disabled={submitting || bikes.length === 0}
                    className="min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                    {submitting ? 'Sending…' : 'Request test ride'}
                  </Button>
                </form>
              )}
            </div>

            {/* Sidebar */}
            <aside className="space-y-6">
              <div className="rounded-lg border border-line bg-white p-6">
                <h2 className="font-serif text-lg font-semibold text-ink">What to bring</h2>
                <ul className="mt-4 space-y-3 text-sm text-[#3a4045]">
                  <li className="flex gap-3">
                    <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-deep" aria-hidden />
                    <span>A valid riding licence</span>
                  </li>
                  <li className="flex gap-3">
                    <Footprints className="mt-0.5 h-4 w-4 shrink-0 text-accent-deep" aria-hidden />
                    <span>Closed shoes — no sandals or slippers</span>
                  </li>
                  <li className="flex gap-3">
                    <HardHat className="mt-0.5 h-4 w-4 shrink-0 text-accent-deep" aria-hidden />
                    <span>Helmet &amp; riding gear are on us</span>
                  </li>
                </ul>
              </div>

              <div className="rounded-lg border border-line bg-mist p-6">
                <h2 className="font-serif text-lg font-semibold text-ink">Showroom hours</h2>
                <p className="mt-3 flex gap-3 text-sm text-[#3a4045]">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent-deep" aria-hidden />
                  <span>{content.showroom_hours}</span>
                </p>
                <p className="mt-3 flex gap-3 text-sm text-[#3a4045]">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-deep" aria-hidden />
                  <span>{content.showroom_address}</span>
                </p>
              </div>

              <div className="rounded-lg border border-line bg-white p-6">
                <h2 className="font-serif text-lg font-semibold text-ink">Quick contact</h2>
                <div className="mt-4 space-y-3">
                  <Button asChild variant="outline" className="min-h-11 w-full">
                    <a href={`tel:${(content.showroom_phone ?? '').replace(/\s+/g, '')}`}>
                      <Phone className="h-4 w-4" aria-hidden /> {content.showroom_phone}
                    </a>
                  </Button>
                  <Button
                    asChild
                    className="min-h-11 w-full bg-[#46875c] text-white hover:bg-[#38704c]"
                  >
                    <a
                      href={`https://wa.me/${(content.showroom_whatsapp ?? '').replace(/[^\d]/g, '')}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp us
                    </a>
                  </Button>
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'contact' })}
                    className="w-full rounded-md px-1 py-1 text-center text-sm font-medium text-accent-brand transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-brand"
                  >
                    Prefer to write? Send us a message
                  </button>
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}

function TestRideSkeleton() {
  return (
    <div aria-hidden className="mt-10 grid gap-8 lg:grid-cols-3">
      <div className="space-y-4 rounded-lg border border-line p-6 md:p-8 lg:col-span-2">
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 rounded-md" />
          ))}
        </div>
        <Skeleton className="h-16 rounded-md" />
        <Skeleton className="h-16 rounded-md sm:w-56" />
        <Skeleton className="h-24 rounded-md" />
        <Skeleton className="h-11 w-48 rounded-md" />
      </div>
      <div className="space-y-6">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-40 rounded-lg" />
        ))}
      </div>
    </div>
  );
}
