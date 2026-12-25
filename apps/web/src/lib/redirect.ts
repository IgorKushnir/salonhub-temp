/**
 * Absolute address of the page to open after sign-in, or `null` when the value is missing or leads
 * to another site. It stays absolute because a path like `//evil.example` is a foreign address.
 */
export function safeRedirect(value: string | null, origin: string): string | null {
  if (!value?.startsWith('/')) return null;
  try {
    const url = new URL(value, origin);
    return url.origin === origin ? url.href : null;
  } catch {
    return null;
  }
}

/** Opens an address that is already localized, which the typed router cannot do. */
export const openAddress = (href: string) => window.location.replace(href);
