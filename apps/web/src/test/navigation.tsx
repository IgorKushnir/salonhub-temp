import type { ReactNode } from 'react';
import { vi } from 'vitest';

/** Replacement of `@/i18n/navigation`: `vi.mock('@/i18n/navigation', () => import('@/test/navigation'))`. */
export const router = { replace: vi.fn(), push: vi.fn() };
export const useRouter = () => router;

type Href =
  string | { pathname: string; params?: Record<string, string>; query?: Record<string, string> };

export function Link({ href, children }: { href: Href; children: ReactNode }) {
  const { pathname, params, query }: Exclude<Href, string> =
    typeof href === 'string' ? { pathname: href } : href;
  const search = query ? `?${new URLSearchParams(query).toString()}` : '';
  const path = pathname.replace(/\[(\w+)\]/g, (_, name: string) => params?.[name] ?? '');
  return <a href={path + search}>{children}</a>;
}
