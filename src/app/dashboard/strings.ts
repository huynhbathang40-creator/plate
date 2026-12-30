// Dashboard words (EN/VI), from Mise. The language itself is Plate's own setting.
import { useMemo } from 'react';
import { useText, type Lang as Locale } from '../strings.ts';
import en from '../../locales/en/dashboard.json';
import vi from '../../locales/vi/dashboard.json';

export type DashKey = keyof typeof en;
export type DashT = (key: DashKey, params?: Record<string, string | number>) => string;

const messages: Record<Locale, Record<DashKey, string>> = { en, vi };

export function dashTranslate(
  locale: Locale,
  key: DashKey,
  params?: Record<string, string | number>,
): string {
  const raw = messages[locale][key] ?? en[key] ?? key;
  return params
    ? raw.replace(/\{(\w+)\}/g, (m, n: string) => (n in params ? String(params[n]) : m))
    : raw;
}

export const makeT =
  (locale: Locale): DashT =>
  (key, params) =>
    dashTranslate(locale, key, params);

export function useDashT(): { t: DashT; locale: Locale } {
  const locale = useText().lang;
  return useMemo(() => ({ t: makeT(locale), locale }), [locale]);
}
