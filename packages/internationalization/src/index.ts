import { defaultLocale, isLocale, locales, type Locale } from '@salonhub/shared/locales';
import { defineRouting } from 'next-intl/routing';
import en from '../messages/en.json';

export { defaultLocale, isLocale, locales, type Locale };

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
    '/login': { en: '/login', ua: '/vkhid' },
    '/login/phone': { en: '/login/phone', ua: '/vkhid/telefon' },
    '/registration': { en: '/registration', ua: '/reiestratsiia' },
    '/profile': { en: '/profile', ua: '/profil' },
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
