// Nepal-specific formatting helpers (shared, client-safe).

/** NPR with South Asian digit grouping: NPR 12,69,900 */
export function formatNpr(n: number, opts?: { withPrefix?: boolean }): string {
  // Show paisa only when the amount actually has a fractional part
  // (backend grand totals are 2dp BigDecimal, e.g. 1,073.50).
  const grouped = n.toLocaleString('en-IN', {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return opts?.withPrefix === false ? grouped : `NPR ${grouped}`;
}

/** "रू 12,69,900" style used in some editorial contexts. */
export function formatNprSymbol(n: number): string {
  return `रू ${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

const KTM_TZ = 'Asia/Kathmandu';

export function formatDate(iso: string | Date | null | undefined): string {
  if (!iso) return '—';
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: KTM_TZ });
}

export function formatDateTime(iso: string | Date | null | undefined): string {
  if (!iso) return '—';
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return '—';
  return `${formatDate(d)} · ${d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: KTM_TZ,
  })}`;
}

/** ISO date (YYYY-MM-DD) for a date input, in Nepal time. */
export function todayIso(): string {
  const now = new Date();
  const ktm = new Date(now.getTime() + 5.75 * 3600 * 1000); // UTC+5:45
  return ktm.toISOString().slice(0, 10);
}

/** Normalize a Nepali phone input to digits for validation. */
export function normalizePhone(raw: string): string {
  return raw.replace(/[\s\-()]/g, '');
}

/** Nepal mobile (+977 9[6-8]XXXXXXXX) or landline. Lenient for demos. */
export function isValidNepalPhone(raw: string): boolean {
  const p = normalizePhone(raw);
  if (/^(?:\+?977)?9[6-8]\d{8}$/.test(p)) return true; // mobile
  if (/^0?1\d{7,8}$/.test(p)) return true; // Kathmandu landline
  if (/^0[2-6]\d{7,8}$/.test(p)) return true; // other landlines
  return false;
}
