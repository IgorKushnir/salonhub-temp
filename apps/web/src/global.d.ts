import type { Locale, Messages } from '@salonhub/internationalization';

declare module 'next-intl' {
  interface AppConfig {
    Locale: Locale;
    Messages: Messages;
  }
}
