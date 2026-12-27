import en from '@salonhub/internationalization/messages/en.json';
import { queryKeys, useApi } from '@salonhub/shared/queries';
import { useQueryClient } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InviteJoin } from '@/components/InviteJoin';
import { apiClient, clearTokens, storeTokens } from '@/lib/api';
import { authResult, user } from '@/test/render';
import { Providers } from './Providers';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

function Probe() {
  useQueryClient();
  const api = useApi();
  return <p>{typeof api.get}</p>;
}

const Intl = ({ children }: { children: ReactNode }) => (
  <NextIntlClientProvider locale="en" messages={en}>
    {children}
  </NextIntlClientProvider>
);

describe('Providers', () => {
  it('provides the query client and api client', () => {
    render(
      <Intl>
        <Providers>
          <Probe />
        </Providers>
      </Intl>,
    );
    expect(screen.getByText('function')).toBeInTheDocument();
  });

  it('forgets personal data when the session ends', () => {
    storeTokens(authResult.tokens);
    let queryClient: ReturnType<typeof useQueryClient> | undefined;
    function Capture() {
      queryClient = useQueryClient();
      return null;
    }
    render(
      <Intl>
        <Providers>
          <Capture />
        </Providers>
      </Intl>,
    );
    queryClient!.setQueryData(queryKeys.me, user);
    act(() => clearTokens());
    expect(queryClient!.getQueryData(queryKeys.me)).toBeUndefined();
  });
});

describe('a public page', () => {
  const open = () =>
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <Providers>
          <InviteJoin token="token" />
        </Providers>
      </NextIntlClientProvider>,
    );

  beforeEach(() => {
    clearTokens();
    vi.spyOn(apiClient, 'get').mockResolvedValue(user);
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      business_name: 'Nails by Anna',
      role: 'MANAGER',
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows what it has loaded to a visitor without a session', async () => {
    open();
    expect(await screen.findByText(/Nails by Anna/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Create an account' })).toBeVisible();
  });

  it('keeps it when the session ends', async () => {
    storeTokens(authResult.tokens);
    open();
    expect(await screen.findByText(/anna@example.com/)).toBeVisible();
    act(clearTokens);
    expect(await screen.findByText(/You need a SalonHub account/)).toBeVisible();
    expect(screen.getByText(/Nails by Anna/)).toBeVisible();
    expect(screen.queryByText(/anna@example.com/)).not.toBeInTheDocument();
  });
});
