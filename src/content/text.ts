/** Small formatting helpers for content strings. Numbers live in one place; both languages stay in sync with the balance. */
import type { L } from '@/core/i18n';

/** Decimal comma in Norwegian, no trailing zeros. */
export const num = (v: number, digits = 1): L => { const s = String(Number(v.toFixed(digits))); return { en: s, no: s.replace('.', ',') }; };
export const pct = (v: number): string => `${Math.round(v * 100)}`;
/** 1st, 2nd, 3rd, 4th, 11th … · 1., 2., 3. */
export const nth = (v: number): L => { const n = Math.round(v), t = n % 100; return { en: `${n}${t > 10 && t < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`, no: `${n}.` }; };
/** Fill `{x}` placeholders in both languages at module load. Values may be L. */
export function fill(t: L, vars: Record<string, number | string | L>): L {
  const f = (s: string, k: 'en' | 'no'): string => s.replace(/\{(\w+)\}/g, (m, key: string) => {
    const v = vars[key]; if (v === undefined) return m;
    return typeof v === 'number' ? num(v)[k] : typeof v === 'string' ? v : v[k];
  });
  return { en: f(t.en, 'en').replace(/(?<![\d.,])1 (second|coin)s\b/g, '1 $1'), no: f(t.no, 'no').replace(/(?<![\d.,])1 (sekund|mynt)er\b/g, '1 $1') };   // one of them is one
}
export const l = (en: string, no: string): L => ({ en, no });
