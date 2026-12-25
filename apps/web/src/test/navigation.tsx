import type { ReactNode } from 'react';
import { vi } from 'vitest';

/** Replacement of `@/i18n/navigation`: `vi.mock('@/i18n/navigation', () => import('@/test/navigation'))`. */
export const router = { replace: vi.fn(), push: vi.fn() };
export const useRouter = () => router;

type Href = string | { pathname: string; query?: Record<string, string> };

export function Link({ href, children }: { href: Href; children: ReactNode }) {
  const { pathname, query } =
    typeof href === 'string' ? { pathname: href, query: undefined } : href;
  const search = query ? `?${new URLSearchParams(query).toString()}` : '';
  return <a href={pathname + search}>{children}</a>;
}
