import { defaultLocale, isLocale, type Locale, type NotificationTemplate } from '@salonhub/shared';
import { createRequire } from 'node:module';

type Messages = { Notifications: Record<NotificationTemplate, string>; Sms: { code: string } };

// The texts live with all other translations. That package is not built, so TypeScript cannot
// include its files here; its JSON is loaded at runtime instead.
const load = createRequire(__filename);
const messages: Record<Locale, Messages> = {
  en: load('@salonhub/internationalization/messages/en.json') as Messages,
  ua: load('@salonhub/internationalization/messages/ua.json') as Messages,
};
const intlLocale: Record<Locale, string> = { en: 'en-GB', ua: 'uk-UA' };

/** The recipient's language, or Ukrainian when it is unknown. */
export function resolveLocale(locale: string | null | undefined): Locale {
  return locale && isLocale(locale) ? locale : defaultLocale;
}

/** Text of the message with a one-time code. It is sent at once and never stored. */
export const renderCode = (locale: Locale, code: string): string =>
  messages[locale].Sms.code.replace('{code}', code);

/** Text of a notification in the recipient's language, with the time local to the business. */
export function renderNotification(notification: {
  template: NotificationTemplate;
  locale: string;
  payload: Record<string, string>;
}): string {
  const locale = resolveLocale(notification.locale);
  const { starts_at, timezone, ...values } = notification.payload;
  if (starts_at) {
    values.time = new Intl.DateTimeFormat(intlLocale[locale], {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timezone,
    }).format(new Date(starts_at));
  }
  return messages[locale].Notifications[notification.template].replace(
    /\{(\w+)\}/g,
    (placeholder, name: string) => values[name] ?? placeholder,
  );
}
