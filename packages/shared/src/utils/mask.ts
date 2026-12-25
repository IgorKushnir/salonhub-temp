/** Input masks and parsers used by PhoneInput, DateInput and NumberInput. */
import { toISODate } from './date';

const digitsOf = (s: string) => s.replace(/\D/g, '');

/** Ukrainian national number (10 digits, no +38) from whatever the user typed or pasted. */
export function nationalPhoneDigits(raw: string): string {
  const rest = raw.startsWith('+38') ? raw.slice(3) : raw;
  let digits = digitsOf(rest);
  if (digits.length > 10 && digits.startsWith('38')) digits = digits.slice(2);
  return digits.slice(0, 10);
}

/** `0671234567` → `+38 (067) 123 45 67` (progressively, e.g. `+38 (067) 12`). */
export function formatPhone(national: string): string {
  const n = national.slice(0, 10);
  if (!n) return '';
  let out = `+38 (${n.slice(0, 3)}`;
  if (n.length > 3) out += `) ${n.slice(3, 6)}`;
  if (n.length > 6) out += ` ${n.slice(6, 8)}`;
  if (n.length > 8) out += ` ${n.slice(8, 10)}`;
  return out;
}

/** `+380671234567` is complete; partial values are not. */
export const isCompletePhone = (value: string) => /^\+38\d{10}$/.test(value);

/** Digits typed into the date field → `DD/MM/YYYY` progressively. */
export function formatDateMask(raw: string): string {
  const d = digitsOf(raw).slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

/** `31/12/2026` → `2026-12-31`, or null when incomplete, impossible or outside `min`/`max` (ISO). */
export function parseDateText(text: string, min?: string, max?: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!m) return null;
  const [, dd, mm, yyyy] = m;
  const date = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
  if (date.getFullYear() !== Number(yyyy) || date.getMonth() !== Number(mm) - 1 || date.getDate() !== Number(dd)) {
    return null;
  }
  const iso = toISODate(date);
  if ((min && iso < min) || (max && iso > max)) return null;
  return iso;
}

/** `2026-12-31` → `31/12/2026`; anything else → empty string. */
export function isoToDateText(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

export interface NumberRules {
  /** Digits allowed after the decimal point. 0 means integers only. */
  decimals?: number;
  allowNegative?: boolean;
}

/** Keeps only what can be part of a number: digits, one decimal point, an optional leading minus. */
export function sanitizeNumberText(raw: string, { decimals = 0, allowNegative = false }: NumberRules = {}): string {
  let text = raw.replace(',', '.');
  const negative = allowNegative && text.trim().startsWith('-');
  text = text.replace(/[^\d.]/g, '');
  if (decimals <= 0) text = text.replace(/\./g, '');
  const [int = '', ...frac] = text.split('.');
  const fraction = frac.join('').slice(0, decimals);
  const body = decimals > 0 && (frac.length > 0) ? `${int}.${fraction}` : int;
  return negative ? `-${body}` : body;
}

/** Number from text, or null when empty / only a sign or a dot. */
export function parseNumberText(text: string): number | null {
  if (text === '' || text === '-' || text === '.' || text === '-.') return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}
