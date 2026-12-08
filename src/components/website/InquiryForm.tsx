'use client';

// Shared public inquiry form — the one entry point into the backend's CRM.
// Posts to `publicService.createInquiry` (POST /api/public/inquiries) with
// subjectType/motorcycleId/variantId supplied by the host page. Works on both
// dark ink sections and light sections via the `tone` prop; shows inline
// validation errors, a branded success card and any ApiError message inline.

import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { CheckCircle2, Loader2, TriangleAlert } from 'lucide-react';
import { publicService } from '@/lib/backend/services';
import { isValidNepalPhone, normalizePhone } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export interface InquiryFormProps {
  /** CRM subject bucket — e.g. 'general' | 'service' | 'test-ride'. */
  subjectType?: string;
  /** Motorcycle unit id when the inquiry is about a specific stock bike. */
  motorcycleId?: string;
  /** Variant id when the inquiry is about a specific model variant. */
  variantId?: string;
  /** Spare part / accessory id when the inquiry is about a specific product. */
  productId?: string;
  /** Serif heading above the fields (omit to keep just the kicker). */
  heading?: string;
  /** One-line blurb under the heading. */
  blurb?: string;
  /** Denser layout for panels / sidebars. */
  compact?: boolean;
  /** 'dark' for ink sections, 'light' for white sections. Default 'dark'. */
  tone?: 'dark' | 'light';
}

const MESSAGE_MAX = 2000;

function FieldError({ dark, children }: { dark: boolean; children: ReactNode }) {
  return <p className={cn('text-[13px] leading-snug', dark ? 'text-[#e3b3aa]' : 'text-bad')}>{children}</p>;
}

export function InquiryForm({
  subjectType = 'general',
  motorcycleId,
  variantId,
  productId,
  heading,
  blurb,
  compact = false,
  tone = 'dark',
}: InquiryFormProps) {
  const id = useId();
  const dark = tone === 'dark';
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  function validate(): Record<string, string> {
    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs.name = 'Please enter your full name (at least 2 characters).';
    if (!isValidNepalPhone(phone)) {
      errs.phone = 'Enter a valid Nepali phone number, e.g. +977 98X XXXX XXXX.';
    }
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) {
      errs.email = 'Enter a valid email address, or leave this empty.';
    }
    const msg = message.trim();
    if (!msg) errs.message = 'Please include a short message.';
    else if (msg.length > MESSAGE_MAX) errs.message = `Message is too long — ${MESSAGE_MAX} characters max.`;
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
      await publicService.createInquiry({
        customerName: name.trim(),
        customerPhone: normalizePhone(phone),
        customerEmail: email.trim() || undefined,
        message: message.trim(),
        subjectType,
        motorcycleId: motorcycleId || undefined,
        variantId: variantId || undefined,
        productId: productId || undefined,
      });
      setDone(true);
    } catch (err) {
      setFormError(err instanceof Error && err.message ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setName('');
    setPhone('');
    setEmail('');
    setMessage('');
    setErrors({});
    setFormError(null);
    setDone(false);
  }

  if (done) {
    return (
      <div
        role="status"
        className={cn('rounded-lg border p-6', dark ? 'border-ok/40 bg-ok/10' : 'border-ok/30 bg-ok/5')}
      >
        <div className="flex items-start gap-3">
          <CheckCircle2
            className={cn('mt-0.5 h-6 w-6 shrink-0', dark ? 'text-[#8ab89a]' : 'text-ok')}
            aria-hidden
          />
          <div className="min-w-0">
            <p
              className={cn(
                'font-serif text-lg font-semibold leading-snug',
                dark ? 'text-white' : 'text-ink',
              )}
            >
              Thank you — the showroom will call you shortly.
            </p>
            <p className={cn('mt-1.5 text-sm', dark ? 'text-white/60' : 'text-[#687780]')}>
              We received your inquiry{phone ? ' and will reach you on' : '.'}{' '}
              {phone ? <span className="font-mono">{normalizePhone(phone)}</span> : null}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={reset}
              className={cn(
                'mt-4 min-h-11',
                dark
                  ? 'border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white'
                  : 'border-[#BFD0D9] bg-transparent text-ink hover:bg-accent-wash hover:text-ink',
              )}
            >
              Send another
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const fieldClasses = dark
    ? 'min-h-11 border-white/15 bg-white/5 text-white placeholder:text-white/40'
    : 'min-h-11 border-[#E1E8EC] bg-white text-[#252B30] placeholder:text-[#687780]';
  const labelClasses = dark ? 'text-white/80' : 'text-ink';
  const hintClasses = dark ? 'text-white/40' : 'text-[#687780]';

  return (
    <form onSubmit={handleSubmit} noValidate className={cn(compact ? 'space-y-3' : 'space-y-4')}>
      <div className="space-y-1.5">
        <p
          className={cn(
            'font-mono text-xs uppercase tracking-[0.25em]',
            dark ? 'text-accent-soft' : 'text-accent-strong',
          )}
        >
          SEND AN INQUIRY
        </p>
        {heading ? (
          <h3
            className={cn(
              'font-serif font-semibold leading-snug',
              compact ? 'text-lg' : 'text-2xl',
              dark ? 'text-white' : 'text-ink',
            )}
          >
            {heading}
          </h3>
        ) : null}
        {blurb ? (
          <p className={cn('text-sm leading-relaxed', dark ? 'text-white/60' : 'text-[#687780]')}>{blurb}</p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-name`} className={labelClasses}>
            Full name <span className="text-bad" aria-hidden>*</span>
          </Label>
          <Input
            id={`${id}-name`}
            name="name"
            autoComplete="name"
            placeholder="Your full name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-required="true"
            aria-invalid={Boolean(errors.name)}
            className={fieldClasses}
          />
          {errors.name ? <FieldError dark={dark}>{errors.name}</FieldError> : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${id}-phone`} className={labelClasses}>
            Phone <span className="text-bad" aria-hidden>*</span>
          </Label>
          <Input
            id={`${id}-phone`}
            name="phone"
            type="tel"
            autoComplete="tel"
            placeholder="+977 98X XXXX XXXX"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            aria-required="true"
            aria-invalid={Boolean(errors.phone)}
            className={fieldClasses}
          />
          {errors.phone ? (
            <FieldError dark={dark}>{errors.phone}</FieldError>
          ) : (
            <p className={cn('text-xs', dark ? 'text-white/50' : 'text-[#687780]')}>
              Mobile or landline — we call you back.
            </p>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${id}-email`} className={labelClasses}>
          Email <span className={cn('text-xs font-normal', hintClasses)}>(optional)</span>
        </Label>
        <Input
          id={`${id}-email`}
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={Boolean(errors.email)}
          className={fieldClasses}
        />
        {errors.email ? <FieldError dark={dark}>{errors.email}</FieldError> : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${id}-message`} className={labelClasses}>
          Message <span className="text-bad" aria-hidden>*</span>
        </Label>
        <Textarea
          id={`${id}-message`}
          name="message"
          rows={compact ? 3 : 5}
          maxLength={MESSAGE_MAX}
          placeholder="How can we help?"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          aria-required="true"
          aria-invalid={Boolean(errors.message)}
          className={cn(dark ? 'border-white/15 bg-white/5 text-white placeholder:text-white/40' : 'border-[#E1E8EC] bg-white text-[#252B30] placeholder:text-[#687780]')}
        />
        {errors.message ? <FieldError dark={dark}>{errors.message}</FieldError> : null}
      </div>

      {formError ? (
        <p
          role="alert"
          className={cn(
            'flex items-start gap-2 rounded-md border px-3 py-2 text-sm',
            dark
              ? 'border-bad/40 bg-bad/15 text-[#eec7c0]'
              : 'border-bad/25 bg-bad/5 text-[#7f443b]',
          )}
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {formError}
        </p>
      ) : null}

      <Button
        type="submit"
        disabled={submitting}
        className="min-h-11 bg-accent-brand px-6 text-ink hover:bg-accent-deep"
      >
        {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
        {submitting ? 'Sending…' : 'Send inquiry'}
      </Button>
    </form>
  );
}

export default InquiryForm;
