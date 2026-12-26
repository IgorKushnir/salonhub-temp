import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BookingSettings } from '@/components/BookingSettings';
import { BusinessHours } from '@/components/BusinessHours';
import { BusinessInfo } from '@/components/BusinessInfo';
import { BusinessLocation } from '@/components/BusinessLocation';
import { ClientList } from '@/components/ClientList';
import { ClientPage, EditClient, NewClient } from '@/components/ClientPage';
import { storeTokens } from '@/lib/api';
import { answer, business } from '@/test/business';
import { authResult, renderApp } from '@/test/render';
import { staffAnswers } from '@/test/staff';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

describe('pages for the owner and managers', () => {
  it.each([
    ['info', BusinessInfo],
    ['location', BusinessLocation],
    ['hours', BusinessHours],
    ['booking settings', BookingSettings],
    ['clients', ClientList],
    ['new client', NewClient],
    ['client', (props: { business_id: string }) => <ClientPage {...props} client_id="x" />],
    ['edit client', (props: { business_id: string }) => <EditClient {...props} client_id="x" />],
  ])('show an employee that they have no access: %s', async (_, Page) => {
    const { api } = renderApp(<Page business_id={business.id} />, ({ get }) =>
      answer(get, staffAnswers({ current: { ...business, my_role: 'EMPLOYEE' } })),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('You have no access to this page');
    expect(screen.getByRole('link', { name: business.name })).toHaveAttribute(
      'href',
      `/businesses/${business.id}`,
    );
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    expect(api.get.mock.calls.some(([path]) => String(path).includes('/clients'))).toBe(false);
  });
});
