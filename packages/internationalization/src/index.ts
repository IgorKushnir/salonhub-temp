import { defineRouting } from 'next-intl/routing';
import en from '../messages/en.json';

export const locales = ['en', 'ua'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

/** URL prefix is `ua`, but the correct BCP 47 / hreflang code for Ukrainian is `uk`. */
export const htmlLang: Record<Locale, string> = { en: 'en', ua: 'uk' };

/**
 * Internal pathnames (keys) are the folder structure under `app/[locale]`.
 * Each locale can have its own public URL, e.g. /en/kyiv/salons and /ua/kyiv/salony.
 */
export const routing = defineRouting({
  locales,
  defaultLocale,
  localePrefix: 'always',
  pathnames: {
    '/': '/',
    '/[city]/salons': {
      en: '/[city]/salons',
      ua: '/[city]/salony',
    },
  },
});

export type Messages = typeof en;

const loaders: Record<Locale, () => Promise<{ default: Messages }>> = {
  en: () => import('../messages/en.json'),
  ua: () => import('../messages/ua.json'),
};

export async function loadMessages(locale: Locale): Promise<Messages> {
  return (await loaders[locale]()).default;
}
