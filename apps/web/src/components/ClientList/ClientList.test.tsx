import { ApiError } from '@salonhub/shared/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storeTokens } from '@/lib/api';
import { answer, business } from '@/test/business';
import { router } from '@/test/navigation';
import { authResult, renderApp } from '@/test/render';
import { client, listed, paramsOf, visitAnswers } from '@/test/visits';
import { ClientList } from './ClientList';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

process.env.TZ = 'America/New_York';

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

const url = `/businesses/${business.id}/clients`;
const second = {
  ...listed,
  id: business.id,
  first_name: 'Ira',
  last_name: null,
  phone: null,
  email: null,
  last_visit: null,
};
const open = (options?: Parameters<typeof visitAnswers>[0]) =>
  renderApp(<ClientList business_id={business.id} />, ({ get }) =>
    answer(get, visitAnswers(options)),
  );
const table = () => screen.findByRole('table', { name: 'List of clients' });
const search = () => screen.findByRole('searchbox', { name: 'Search by name, phone or email' });

describe('the list of clients', () => {
  it('shows contacts and the latest visit', async () => {
    open({ clients: [listed, second] });
    const [, first, last] = within(await table()).getAllByRole('row');
    expect(within(first!).getByRole('link', { name: 'Olena Marchuk' })).toHaveAttribute(
      'href',
      `${url}/${client.id}`,
    );
    expect(first).toHaveTextContent('+380671112233');
    expect(first).toHaveTextContent('olena@example.com');
    expect(first).toHaveTextContent('Jan 9, 2026, 10:00 – 11:00');
    expect(last).toHaveTextContent('Ira');
    expect(last).toHaveTextContent('No visits');
    expect(screen.getByRole('link', { name: 'Add a client' })).toHaveAttribute(
      'href',
      `${url}/new`,
    );
  });

  it('opens a client from any place of the row', async () => {
    open();
    await userEvent.click(within(await table()).getByText('Jan 9, 2026', { exact: false }));
    expect(router.push).toHaveBeenCalledExactlyOnceWith({
      pathname: '/businesses/[business_id]/clients/[client_id]',
      params: { business_id: business.id, client_id: client.id },
    });
  });

  it('sends one request for five letters typed quickly', async () => {
    const { api } = open();
    await table();
    await userEvent.type(await search(), 'olena');
    await waitFor(() =>
      expect(paramsOf(api.get, 'clients')).toEqual([{ page: 1 }, { page: 1, search: 'olena' }]),
    );
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(paramsOf(api.get, 'clients')).toHaveLength(2);
  });

  it('says that nothing was found and still offers to add a client', async () => {
    open({ clients: [] });
    expect(await screen.findByRole('note')).toHaveTextContent('There are no clients yet');
    await userEvent.type(await search(), 'x');
    expect(await screen.findByText('No client matches the search')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Add a client' })).toBeVisible();
  });

  it('loads more clients', async () => {
    const { api } = open();
    const rest = api.get.getMockImplementation()!;
    api.get.mockImplementation((path: string, config?: { params: { page: number } }) =>
      path === url
        ? Promise.resolve({
            items: [config!.params.page === 1 ? listed : second],
            total: 2,
            page: config!.params.page,
            page_size: 1,
          })
        : (rest(path) as unknown),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Show more' }));
    expect(await screen.findByRole('link', { name: 'Ira' })).toBeVisible();
  });

  it('offers to load the list again', async () => {
    const { api } = renderApp(<ClientList business_id={business.id} />, ({ get }) =>
      answer(get, { ...visitAnswers(), [url]: new ApiError('Network Error') }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the data');
    answer(api.get, visitAnswers());
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await table()).toBeVisible();
  });
});
