import { defaultLocale, isLocale, locales, type Locale } from '@salonhub/shared/locales';
import { defineRouting } from 'next-intl/routing';
import en from '../messages/en.json';
import adminInvite from '../paths/admin-invite.json';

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
    '/salons': { en: '/salons', ua: '/salony' },
    '/salons/[category]': { en: '/salons/[category]', ua: '/salony/[category]' },
    '/[city]/salons/[category]': {
      en: '/[city]/salons/[category]',
      ua: '/[city]/salony/[category]',
    },
    '/business/[slug]': { en: '/business/[slug]', ua: '/biznes/[slug]' },
    '/business/[slug]/book/[procedure_id]': {
      en: '/business/[slug]/book/[procedure_id]',
      ua: '/biznes/[slug]/zapys/[procedure_id]',
    },
    '/for-business': { en: '/for-business', ua: '/dlia-biznesu' },
    '/login': { en: '/login', ua: '/vkhid' },
    '/login/phone': { en: '/login/phone', ua: '/vkhid/telefon' },
    '/registration': { en: '/registration', ua: '/reiestratsiia' },
    '/profile': { en: '/profile', ua: '/profil' },
    '/favorites': { en: '/favorites', ua: '/obrani' },
    '/reviews': { en: '/reviews', ua: '/vidhuky' },
    '/visits': { en: '/visits', ua: '/vizyty' },
    '/businesses': { en: '/businesses', ua: '/biznesy' },
    '/businesses/new': { en: '/businesses/new', ua: '/biznesy/novyi' },
    '/businesses/[business_id]': {
      en: '/businesses/[business_id]',
      ua: '/biznesy/[business_id]',
    },
    '/businesses/[business_id]/info': {
      en: '/businesses/[business_id]/info',
      ua: '/biznesy/[business_id]/dani',
    },
    '/businesses/[business_id]/location': {
      en: '/businesses/[business_id]/location',
      ua: '/biznesy/[business_id]/roztashuvannia',
    },
    '/businesses/[business_id]/working-hours': {
      en: '/businesses/[business_id]/working-hours',
      ua: '/biznesy/[business_id]/hodyny-roboty',
    },
    '/businesses/[business_id]/procedures': {
      en: '/businesses/[business_id]/procedures',
      ua: '/biznesy/[business_id]/posluhy',
    },
    '/businesses/[business_id]/procedures/new': {
      en: '/businesses/[business_id]/procedures/new',
      ua: '/biznesy/[business_id]/posluhy/nova',
    },
    '/businesses/[business_id]/procedures/[procedure_id]': {
      en: '/businesses/[business_id]/procedures/[procedure_id]',
      ua: '/biznesy/[business_id]/posluhy/[procedure_id]',
    },
    '/businesses/[business_id]/employees': {
      en: '/businesses/[business_id]/employees',
      ua: '/biznesy/[business_id]/pratsivnyky',
    },
    '/businesses/[business_id]/employees/new': {
      en: '/businesses/[business_id]/employees/new',
      ua: '/biznesy/[business_id]/pratsivnyky/novyi',
    },
    '/businesses/[business_id]/employees/[employee_id]': {
      en: '/businesses/[business_id]/employees/[employee_id]',
      ua: '/biznesy/[business_id]/pratsivnyky/[employee_id]',
    },
    '/businesses/[business_id]/calendar': {
      en: '/businesses/[business_id]/calendar',
      ua: '/biznesy/[business_id]/kalendar',
    },
    '/businesses/[business_id]/appointments': {
      en: '/businesses/[business_id]/appointments',
      ua: '/biznesy/[business_id]/vizyty',
    },
    '/businesses/[business_id]/clients': {
      en: '/businesses/[business_id]/clients',
      ua: '/biznesy/[business_id]/kliienty',
    },
    '/businesses/[business_id]/clients/new': {
      en: '/businesses/[business_id]/clients/new',
      ua: '/biznesy/[business_id]/kliienty/novyi',
    },
    '/businesses/[business_id]/clients/[client_id]': {
      en: '/businesses/[business_id]/clients/[client_id]',
      ua: '/biznesy/[business_id]/kliienty/[client_id]',
    },
    '/businesses/[business_id]/clients/[client_id]/edit': {
      en: '/businesses/[business_id]/clients/[client_id]/edit',
      ua: '/biznesy/[business_id]/kliienty/[client_id]/redahuvannia',
    },
    '/businesses/[business_id]/discounts': {
      en: '/businesses/[business_id]/discounts',
      ua: '/biznesy/[business_id]/znyzhky',
    },
    '/businesses/[business_id]/appointment-reminders': {
      en: '/businesses/[business_id]/appointment-reminders',
      ua: '/biznesy/[business_id]/nahadyvannia-pro-vizyt',
    },
    '/businesses/[business_id]/reviews': {
      en: '/businesses/[business_id]/reviews',
      ua: '/biznesy/[business_id]/vidhuky',
    },
    '/businesses/[business_id]/statistics': {
      en: '/businesses/[business_id]/statistics',
      ua: '/biznesy/[business_id]/statystyka',
    },
    '/businesses/[business_id]/booking-settings': {
      en: '/businesses/[business_id]/booking-settings',
      ua: '/biznesy/[business_id]/nalashtuvannia-zapysu',
    },
    '/invite/[token]': { en: '/invite/[token]', ua: '/zaproshennia/[token]' },
    '/admin': '/admin',
    '/admin/businesses/[business_id]': {
      en: '/admin/businesses/[business_id]',
      ua: '/admin/biznesy/[business_id]',
    },
    '/admin/suggestions': { en: '/admin/suggestions', ua: '/admin/propozytsii' },
    '/admin/admins': { en: '/admin/admins', ua: '/admin/administratory' },
    // In a JSON file, because the server command that invites the first admin needs it too.
    '/admin/invite/[token]': adminInvite,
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
