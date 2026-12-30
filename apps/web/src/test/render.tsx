import en from '@salonhub/internationalization/messages/en.json';
import ua from '@salonhub/internationalization/messages/ua.json';
import type { User } from '@salonhub/shared';
import type { ApiClient } from '@salonhub/shared/api';
import { ApiProvider } from '@salonhub/shared/queries';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { vi, type Mock } from 'vitest';
import { Toasts } from '@/components/Toasts';

export const user: User = {
  id: '3f2b8c1e-5d47-4a9b-8c6d-1e2f3a4b5c6d',
  email: 'anna@example.com',
  phone: '+380501234567',
  first_name: 'Anna',
  last_name: 'Koval',
  birthday: '1990-05-04',
  news_subscribed: false,
  avatar: null,
  locale: 'en',
  is_admin: false,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
};

export const authResult = {
  user,
  tokens: {
    access_token: 'access',
    refresh_token: 'refresh',
    expires_at: '2026-02-01T00:00:00.000Z',
  },
};

type ApiMocks = Record<'get' | 'post' | 'put' | 'patch' | 'delete', Mock>;

const mocks = (): ApiMocks => ({
  get: vi.fn((url: string) => Promise.resolve<unknown>(url === '/users/me/media' ? [] : user)),
  post: vi.fn(),
  put: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
});

/** The providers of every page around it. */
export function appTree(
  ui: ReactNode,
  locale: 'en' | 'ua' = 'en',
  api = mocks(),
  queryClient = new QueryClient(),
) {
  return (
    <NextIntlClientProvider locale={locale} messages={locale === 'en' ? en : ua}>
      <QueryClientProvider client={queryClient}>
        <ApiProvider client={api as unknown as ApiClient}>
          <Toasts>{ui}</Toasts>
        </ApiProvider>
      </QueryClientProvider>
    </NextIntlClientProvider>
  );
}

/**
 * Renders with English messages, unless told otherwise, and an API client whose methods are mocks. `prepare` runs before
 * the first render; by default the profile loads.
 */
export function renderApp(
  ui: ReactNode,
  prepare?: (api: ApiMocks) => void,
  locale: 'en' | 'ua' = 'en',
) {
  const api = mocks();
  prepare?.(api);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(appTree(ui, locale, api, queryClient));
  return { api, queryClient };
}
