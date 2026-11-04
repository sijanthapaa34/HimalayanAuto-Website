'use client';

// Shared inquiry form used on motorcycle detail, product detail and the contact
// page. Client-side validation with inline errors, posts to the public
// inquiries API and shows an inline success state (plus a sonner toast).

import { useId, useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2, TriangleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { apiSend } from '@/lib/client-api';
import { isValidNepalPhone } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export type InquiryFormType = 'MOTORCYCLE' | 'ACCESSORY' | 'PART' | 'GENERAL' | 'CALLBACK';

const TYPE_LABELS: Record<InquiryFormType, string> = {
  MOTORCYCLE: 'motorcycle',
  ACCESSORY: 'accessory',
  PART: 'spare part',
  GENERAL: 'message',
  CALLBACK: 'callback',
};

interface InquiryFormProps {
  type: InquiryFormType;
  refSlug?: string;
  refLabel?: string;
  title?: string;
  submitLabel?: string;
  className?: string;
}

export function InquiryForm({
  type,
  refSlug,
  refLabel,
  title,
  submitLabel = 'Send inquiry',
  className,
}: InquiryFormProps) {
  const id = useId();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<{ firstName: string; phone: string; label: string } | null>(null);

  function validate(): Record<string, string> {
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'Please enter your full name.';
    if (!isValidNepalPhone(phone)) {
      errs.phone = 'Enter a valid Nepali phone number, e.g. +977 98X XXXX XXXX.';
    }
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) {
      errs.email = 'Enter a valid email address, or leave this empty.';
    }
    if (type === 'GENERAL' && message.trim().length < 10) {
      errs.message = 'Please tell us a little more (at least 10 characters).';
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
      await apiSend('/api/public/inquiries', 'POST', {
        type,
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        message: message.trim() || undefined,
        refSlug,
        refLabel,
      });
      const firstName = name.trim().split(/\s+/)[0] ?? 'there';
      setDone({ firstName, phone: phone.trim(), label: TYPE_LABELS[type] });
      toast.success(`Thanks ${firstName}! We received your ${TYPE_LABELS[type]} request.`);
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
    setMessage('');
    setErrors({});
    setFormError(null);
    setDone(null);
  }

  if (done) {
    return (
      <div role="status" className={cn('rounded-lg border border-[#46875c]/30 bg-[#46875c]/5 p-6', className)}>
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[#46875c]" aria-hidden />
          <div>
            <p className="font-serif text-lg font-semibold leading-snug text-ink">
              Thanks {done.firstName}! We received your {done.label} request and will call you on{' '}
              <span className="font-mono">{done.phone}</span> shortly.
            </p>
            <Button type="button" variant="outline" className="mt-4 min-h-11" onClick={reset}>
              Send another
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className={cn('space-y-4', className)}>
      {title ? <h3 className="font-serif text-xl font-semibold text-ink">{title}</h3> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-name`}>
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
            className="min-h-11"
          />
          {errors.name ? <p className="text-sm text-bad">{errors.name}</p> : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${id}-phone`}>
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
            className="min-h-11"
          />
          {errors.phone ? (
            <p className="text-sm text-bad">{errors.phone}</p>
          ) : (
            <p className="text-xs text-[#6f7578]">Mobile or landline — we call you back.</p>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${id}-email`}>
          Email <span className="text-xs font-normal text-[#6f7578]">(optional)</span>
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
          className="min-h-11"
        />
        {errors.email ? <p className="text-sm text-bad">{errors.email}</p> : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${id}-message`}>
          Message{' '}
          {type === 'GENERAL' ? (
            <span className="text-bad" aria-hidden>*</span>
          ) : (
            <span className="text-xs font-normal text-[#6f7578]">(optional)</span>
          )}
        </Label>
        <Textarea
          id={`${id}-message`}
          name="message"
          rows={4}
          placeholder={type === 'GENERAL' ? 'How can we help?' : 'Anything you would like to ask?'}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          aria-required={type === 'GENERAL' ? 'true' : undefined}
          aria-invalid={Boolean(errors.message)}
        />
        {errors.message ? <p className="text-sm text-bad">{errors.message}</p> : null}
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
        disabled={submitting}
        className="min-h-11 bg-accent-brand px-6 text-white hover:bg-accent-deep"
      >
        {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
        {submitting ? 'Sending…' : submitLabel}
      </Button>
    </form>
  );
}
