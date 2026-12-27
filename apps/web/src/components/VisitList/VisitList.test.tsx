import { ApiError } from '@salonhub/shared/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { storeTokens } from '@/lib/api';
import { answer, business } from '@/test/business';
import { authResult, renderApp } from '@/test/render';
import { findToast } from '@/test/toasts';
import { olha } from '@/test/staff';
import { finished, manicure, NOW, paramsOf, started, visit, visitAnswers } from '@/test/visits';
import { VisitList } from './VisitList';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));
vi.mock('next/navigation', () => import('@/test/search-params'));

// The browser is not where the business is.
process.env.TZ = 'America/New_York';

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  window.history.replaceState(null, '', '/visits');
  storeTokens(authResult.tokens);
});
afterEach(() => {
  vi.useRealTimers();
});

type Options = Parameters<typeof visitAnswers>[0];
const open = (options?: Options) =>
  renderApp(<VisitList business_id={business.id} />, ({ get }) =>
    answer(get, visitAnswers(options)),
  );
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));
const choose = async (list: string, option: string) => {
  await userEvent.click(await screen.findByRole('button', { name: list }));
  await userEvent.click(screen.getByRole('option', { name: option }));
};
const table = () => screen.findByRole('table', { name: 'List of visits' });
const menu = async (index = 0) => {
  await table();
  await userEvent.click(screen.getAllByRole('button', { name: /^Actions: / })[index]!);
  return screen.getAllByRole('menuitem').map((item) => item.textContent);
};
const last = (get: Parameters<typeof paramsOf>[0]) => paramsOf(get, 'appointments').at(-1);

describe('the list of visits', () => {
  it('shows each visit in the time of the business, the latest first', async () => {
    expect(new Date(NOW).getHours()).toBe(17);
    const { api } = open();
    const [, row] = within(await table()).getAllByRole('row');
    expect(row).toHaveTextContent('Olena Marchuk');
    expect(row).toHaveTextContent('Manicure');
    expect(row).toHaveTextContent('Olha Bila');
    expect(row).toHaveTextContent('Jan 9, 2026, 10:00 – 11:00');
    // The price of the booking, not the current one.
    expect(row).toHaveTextContent('450.00 UAH');
    expect(row).toHaveTextContent('Scheduled');
    expect(paramsOf(api.get, 'appointments')).toEqual([{ sort: 'date-desc', page: 1 }]);
    expect(screen.getByRole('columnheader', { name: 'Date and time' })).toHaveAttribute(
      'aria-sort',
      'descending',
    );
  });

  it.each([
    ['en', 'Deleted client'],
    ['ua', 'Видалений клієнт'],
  ] as const)('shows a deleted client without a name: %s', async (locale, name) => {
    const answers = visitAnswers({
      visits: [
        {
          ...finished,
          client: {
            ...visit.client,
            first_name: 'x',
            last_name: null,
            phone: null,
            is_deleted: true,
          },
        },
      ],
    });
    renderApp(<VisitList business_id={business.id} />, ({ get }) => answer(get, answers), locale);
    expect(await screen.findByRole('button', { name })).toBeVisible();
  });

  it('means the current day of the business by "today"', async () => {
    const { api } = open();
    await choose('Period', 'Today');
    await waitFor(() =>
      expect(last(api.get)).toMatchObject({
        from: '2026-01-07T22:00:00.000Z',
        to: '2026-01-08T22:00:00.000Z',
      }),
    );
  });

  it('keeps filters and sorting in the address', async () => {
    const { api } = open();
    await choose('Status', 'No-show');
    await userEvent.click(screen.getByRole('button', { name: 'Employees' }));
    await userEvent.click(screen.getByRole('checkbox', { name: /Olha Bila/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Procedures' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Manicure' }));
    await userEvent.click(within(await table()).getByRole('button', { name: 'Price' }));
    const search = new URLSearchParams([
      ['procedure', manicure.id],
      ['employee', olha.id],
      ['status', 'NO_SHOW'],
      ['sort', 'price-asc'],
    ]);
    expect(window.location.search).toBe(`?${search.toString()}`);
    await waitFor(() =>
      expect(last(api.get)).toEqual({
        procedure_id: [manicure.id],
        employee_id: [olha.id],
        status: 'NO_SHOW',
        sort: 'price-asc',
        page: 1,
      }),
    );
  });

  it('applies the address after a reload and ignores what it does not know', async () => {
    window.history.replaceState(null, '', '/visits?status=CANCELLED&sort=client-asc&employee=x');
    const { api } = open();
    await table();
    expect(last(api.get)).toEqual({ status: 'CANCELLED', sort: 'client-asc', page: 1 });
    expect(screen.getByRole('button', { name: 'Status' })).toHaveTextContent('Cancelled');
  });

  it('can be sorted without the headers, for small screens', async () => {
    const { api } = open();
    await table();
    await choose('Sort by', 'Client, Z to A');
    await waitFor(() => expect(last(api.get)).toMatchObject({ sort: 'client-desc' }));
  });

  it('loads more visits', async () => {
    const { api } = open();
    const rest = api.get.getMockImplementation()!;
    api.get.mockImplementation((url: string, config?: { params: { page: number } }) =>
      url.endsWith('/appointments')
        ? Promise.resolve({
            items: [config!.params.page === 1 ? visit : finished],
            total: 2,
            page: config!.params.page,
            page_size: 1,
          })
        : (rest(url) as unknown),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Show more' }));
    await waitFor(async () => expect(within(await table()).getAllByRole('row')).toHaveLength(3));
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
  });

  it('explains an empty list and offers the first visit', async () => {
    open({ visits: [] });
    expect(await screen.findByRole('note')).toHaveTextContent('There are no visits yet');
    await press('Record the first visit');
    expect(screen.getByRole('dialog', { name: 'New visit' })).toBeVisible();
  });

  it('offers to clear the filters when nothing matches, and keeps the sorting', async () => {
    window.history.replaceState(null, '', '/visits?period=week&sort=price-asc');
    open({ visits: [] });
    expect(await screen.findByRole('note')).toHaveTextContent('No visits match the filters');
    await press('Clear the filters');
    expect(window.location.search).toBe('?sort=price-asc');
    expect(await screen.findByText(/There are no visits yet/)).toBeVisible();
  });

  it('offers to load the list again', async () => {
    const url = `/businesses/${business.id}/appointments`;
    const { api } = renderApp(<VisitList business_id={business.id} />, ({ get }) =>
      answer(get, { ...visitAnswers(), [url]: new ApiError('Network Error') }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the data');
    answer(api.get, visitAnswers());
    await press('Try again');
    expect(await table()).toBeVisible();
  });

  it('has no filter by employee for an employee', async () => {
    window.history.replaceState(null, '', `/visits?employee=${olha.id}`);
    const { api } = open({ current: { ...business, my_role: 'EMPLOYEE' } });
    await table();
    expect(screen.queryByRole('button', { name: 'Employees' })).not.toBeInTheDocument();
    expect(last(api.get)).toEqual({ sort: 'date-desc', page: 1 });
  });
});

describe('finishing a visit', () => {
  it('offers only changing and cancelling before the start', async () => {
    open();
    expect(await menu()).toEqual(['Change', 'Cancel the visit']);
  });

  it('offers the results once the visit has started', async () => {
    open({ visits: [started] });
    expect(await menu()).toEqual(['Change', 'Complete', 'No-show', 'Cancel the visit']);
  });

  it.each(['COMPLETED', 'CANCELLED', 'NO_SHOW'] as const)(
    'offers nothing after %s',
    async (status) => {
      open({ visits: [{ ...started, status }] });
      expect(await menu()).toEqual(['Open']);
    },
  );

  it('completes a visit and loads the list again', async () => {
    const { api } = open({ visits: [started] });
    const done = { ...started, status: 'COMPLETED' as const };
    api.patch.mockImplementation(() => {
      answer(api.get, visitAnswers({ visits: [done] }));
      return Promise.resolve(done);
    });
    await menu();
    await userEvent.click(screen.getByRole('menuitem', { name: 'Complete' }));
    expect(api.patch).toHaveBeenCalledExactlyOnceWith(
      `/businesses/${business.id}/appointments/${started.id}/status`,
      { status: 'COMPLETED' },
    );
    expect(await findToast('success')).toHaveTextContent('The visit is completed');
    expect(await within(await table()).findByText('Completed')).toBeVisible();
  });

  it('asks before cancelling, and sends nothing when the visit is kept', async () => {
    const { api } = open();
    await menu();
    await userEvent.click(screen.getByRole('menuitem', { name: 'Cancel the visit' }));
    const dialog = screen.getByRole('dialog', { name: 'Cancel this visit?' });
    expect(dialog).toHaveTextContent('Olena Marchuk, Jan 9, 2026, 10:00 – 11:00');
    expect(dialog).toHaveTextContent('The client will not be told automatically');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep the visit' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('cancels after the confirmation', async () => {
    const { api } = open();
    api.patch.mockResolvedValue({ ...visit, status: 'CANCELLED' });
    await menu();
    await userEvent.click(screen.getByRole('menuitem', { name: 'Cancel the visit' }));
    await press('Cancel the visit');
    expect(await findToast('success')).toHaveTextContent('The visit is cancelled');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('says that somebody else was faster, and shows the current status', async () => {
    const { api } = open({ visits: [started] });
    api.patch.mockImplementation(() => {
      answer(api.get, visitAnswers({ visits: [{ ...started, status: 'CANCELLED' }] }));
      return Promise.reject(
        new ApiError('x', {
          status: 409,
          code: 'ILLEGAL_STATUS_TRANSITION',
          data: { status: 'CANCELLED' },
        }),
      );
    });
    await menu();
    await userEvent.click(screen.getByRole('menuitem', { name: 'Complete' }));
    expect(await findToast('error')).toHaveTextContent(
      'Somebody has already changed this visit',
    );
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(await within(await table()).findByText('Cancelled')).toBeVisible();
  });
});
