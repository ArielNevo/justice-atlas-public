import type { Value } from './types';

const nf = new Intl.NumberFormat('he-IL', { maximumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat('he-IL', { maximumFractionDigits: 0 });

export const fmt = (n: number | null | undefined, digits = 1) =>
  n == null || Number.isNaN(n) ? '—' : (digits === 0 ? nf0 : nf).format(n);

export const fmtPct = (n: number | null | undefined, digits = 1) =>
  n == null || Number.isNaN(n) ? '—' : ltr(new Intl.NumberFormat('he-IL', { maximumFractionDigits: digits }).format(n) + '%');

// LRI…PDI: מספר עם סימן נשאר בסדר הנכון גם בתוך טקסט עברי
const ltr = (s: string) => '\u2066' + s + '\u2069';

export const fmtSigned = (n: number | null | undefined) =>
  n == null ? '—' : ltr((n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n)) + '%');

/** מספר מקוצר: 2.1 מיליון, 14 אלף */
export function fmtCompact(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return '—';
  const a = Math.abs(n);
  if (a >= 1e6) return nf.format(n / 1e6) + ' מיליון';
  if (a >= 1e4) return nf0.format(n / 1e3) + ' אלף';
  return nf.format(n);
}

/** הצגת ערך: מספר מעוצב, עם היחידה שלו אם יש */
export function showValue(v: Value | undefined, unit = ''): string {
  if (!v) return '';
  if (unit === '%') return fmtPct(v.v);
  return fmt(v.v) + (unit ? ' ' + unit : '');
}

export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
