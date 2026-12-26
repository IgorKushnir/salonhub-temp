import type { ReactNode } from 'react';
import { vi } from 'vitest';

/** Replacement of `@/i18n/navigation`: `vi.mock('@/i18n/navigation', () => import('@/test/navigation'))`. */
export const router = { replace: vi.fn(), push: vi.fn() };
export const useRouter = () => router;

type Href =
  string | { pathname: string; params?: Record<string, string>; query?: Record<string, string> };

function toPath(href: Href) {
  const { pathname, params, query }: Exclude<Href, string> =
    typeof href === 'string' ? { pathname: href } : href;
  const search = query ? `?${new URLSearchParams(query).toString()}` : '';
  return pathname.replace(/\[(\w+)\]/g, (_, name: string) => params?.[name] ?? '') + search;
}

export const getPathname = ({ locale, href }: { locale: string; href: Href }) =>
  `/${locale}${toPath(href)}`;

export function Link({ href, children }: { href: Href; children: ReactNode }) {
  return <a href={toPath(href)}>{children}</a>;
}
