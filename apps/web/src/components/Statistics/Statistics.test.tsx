import type { Statistics as Numbers, StaffEmployee } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { onlineManager } from '@tanstack/react-query';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { storeTokens } from '@/lib/api';
import { answer, business } from '@/test/business';
import { authResult, renderApp } from '@/test/render';
import { anna, olha, staffAnswers } from '@/test/staff';
import { Statistics } from './Statistics';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));
vi.mock('next/navigation', () => import('@/test/search-params'));

const url = `/businesses/${business.id}`;
/** Thursday 8 January 2026 in Kyiv. */
const NOW = new Date('2026-01-08T09:00:00Z');

const numbers: Numbers = {
  from: '2026-01-01',
  to: '2026-01-31',
  currency: 'UAH',
  revenue: 150000,
  visits: 3,
  previous_revenue: 100000,
  previous_visits: 4,
  points: ['01', '08', '15', '22', '29'].map((day, i) => ({
    date: `2026-01-${day}`,
    revenue: i ? 0 : 150000,
    visits: i ? 0 : 3,
  })),
  procedures: [{ id: 'p1', name: 'French manicure', visits: 3 }],
  employees: [
    { id: olha.id, first_name: 'Olha', last_name: 'Bila', revenue: 150000, visits: 3 },
  ],
};
const empty: Numbers = {
  ...numbers,
  revenue: 0,
  visits: 0,
  previous_revenue: 0,
  previous_visits: 0,
  procedures: [],
  employees: [],
  points: numbers.points.map((point) => ({ ...point, revenue: 0, visits: 0 })),
};

interface Options {
  search?: string;
  employees?: StaffEmployee[];
  current?: typeof business;
  statistics?: Numbers | Error;
  locale?: 'en' | 'ua';
}

function start({
  search = '',
  employees = [anna, olha],
  current = business,
  statistics = numbers,
  locale = 'en',
}: Options = {}) {
  window.history.replaceState(null, '', `/statistics${search}`);
  return renderApp(
    <Statistics business_id={business.id} />,
    (api) => {
      answer(api.get, staffAnswers({ current, employees }));
      const rest = api.get.getMockImplementation()!;
      api.get.mockImplementation((address: string, config?: object) => {
        if (address !== `${url}/statistics`) return rest(address, config) as unknown;
        return statistics instanceof Error
          ? Promise.reject(statistics)
          : Promise.resolve(statistics);
      });
    },
    locale,
  );
}

type Api = ReturnType<typeof start>['api'];
const asked = (api: Api) =>
  api.get.mock.calls
    .filter(([address]) => address === `${url}/statistics`)
    .map(([, config]) => (config as { params: object }).params);
const lastAsked = (api: Api) => asked(api).at(-1);
const card = (name: string) => screen.getByRole('heading', { name }).parentElement!;
const loaded = () => screen.findByRole('heading', { name: 'Trend' });
const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  storeTokens(authResult.tokens);
});
afterEach(() => {
  vi.useRealTimers();
  onlineManager.setOnline(true);
});

describe('totals', () => {
  it('shows the current month with the change from the previous one', async () => {
    const { api } = start();
    await loaded();
    expect(lastAsked(api)).toEqual({ view: 'month', date: '2026-01-01' });
    expect(screen.getByRole('button', { name: 'January 2026' })).toBeInTheDocument();
    expect(card('Revenue')).toHaveTextContent('1500.00 UAH+50%');
    expect(card('Revenue')).toHaveTextContent('Completed visits only.');
    expect(card('Visits')).toHaveTextContent('3−25%');
  });

  it('shows zero and no change when both periods are empty', async () => {
    start({ statistics: empty });
    await loaded();
    expect(card('Revenue')).toHaveTextContent('0.00 UAH0%');
  });

  it('shows no percentage when there was nothing before', async () => {
    start({ statistics: { ...empty, visits: 2 } });
    await loaded();
    expect(card('Visits')).toHaveTextContent('2');
    expect(card('Visits')).not.toHaveTextContent('%');
  });
});

describe('chart and lists', () => {
  it('switches the chart between revenue and visits', async () => {
    start();
    await loaded();
    expect(screen.getByRole('img', { name: 'Revenue over the period, UAH' })).toBeInTheDocument();
    expect(screen.getByText('Jan 1: 1500')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: 'Visits' }));
    expect(screen.getByRole('img', { name: 'Visits over the period' })).toBeInTheDocument();
    expect(screen.getByText('Jan 1: 3')).toBeInTheDocument();
    expect(window.location.search).toBe('?chart=visits');
  });

  it('charts the seven days of a week from Monday to Sunday', async () => {
    const points = [5, 6, 7, 8, 9, 10, 11].map((day) => ({
      date: `2026-01-${String(day).padStart(2, '0')}`,
      revenue: 0,
      visits: 0,
    }));
    start({ search: '?view=week', statistics: { ...empty, points } });
    await loaded();
    const titles = [...screen.getByRole('img').querySelectorAll('circle title')];
    expect(titles.map((title) => title.textContent)).toEqual(
      points.map((_, i) => `Jan ${i + 5}: 0`),
    );
  });

  it('lists popular procedures and top employees', async () => {
    start();
    await loaded();
    const procedures = screen.getByRole('heading', { name: 'Popular procedures' }).closest('section')!;
    expect(within(procedures).getByRole('listitem')).toHaveTextContent('French manicure3');
    const top = screen.getByRole('heading', { name: 'Top employees' }).closest('section')!;
    expect(within(top).getByRole('listitem')).toHaveTextContent('Olha Bila3 visits1500.00 UAH');
  });

  it('says that an empty period has no visits, with a flat chart', async () => {
    start({ statistics: empty });
    await loaded();
    expect(screen.getAllByText('No visits in this period')).toHaveLength(2);
    const chart = screen.getByRole('img', { name: 'Revenue over the period, UAH' });
    const titles = [...chart.querySelectorAll('circle title')];
    expect(titles).toHaveLength(5);
    expect(titles.every((title) => title.textContent?.endsWith(': 0'))).toBe(true);
  });
});

describe('choosing the period', () => {
  it('moves to the previous month and back to today', async () => {
    const { api } = start();
    await loaded();
    await userEvent.click(button('Previous month'));
    await waitFor(() => expect(lastAsked(api)).toEqual({ view: 'month', date: '2025-12-01' }));
    expect(window.location.search).toBe('?date=2025-12-01');
    await userEvent.click(button('Today'));
    expect(window.location.search).toBe('');
  });

  it('returns to today when the arrows lead back to the current period', async () => {
    const { api } = start();
    await loaded();
    await userEvent.click(button('Previous month'));
    await userEvent.click(button('Next month'));
    expect(window.location.search).toBe('');
    await userEvent.click(screen.getByRole('radio', { name: 'Week' }));
    await waitFor(() => expect(lastAsked(api)).toEqual({ view: 'week', date: '2026-01-05' }));
  });

  it('does not show the numbers of another period while offline', async () => {
    start();
    await loaded();
    onlineManager.setOnline(false);
    await userEvent.click(button('Previous month'));
    expect(screen.getByRole('button', { name: 'December 2025' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Revenue' })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
  });

  it('opens a future period', async () => {
    const { api } = start();
    await loaded();
    await userEvent.click(button('Next month'));
    await waitFor(() => expect(lastAsked(api)).toEqual({ view: 'month', date: '2026-02-01' }));
  });

  it('switches to weeks and takes the week of a picked date', async () => {
    const { api } = start();
    await loaded();
    await userEvent.click(screen.getByRole('radio', { name: 'Week' }));
    await waitFor(() => expect(lastAsked(api)).toEqual({ view: 'week', date: '2026-01-05' }));

    await userEvent.click(screen.getByRole('button', { name: /January 5/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Thursday, January 15, 2026' }));
    await waitFor(() => expect(lastAsked(api)).toEqual({ view: 'week', date: '2026-01-12' }));
    expect(window.location.search).toBe('?view=week&date=2026-01-15');
  });
});

describe('choosing the employee', () => {
  it('asks for one employee and hides the top employees', async () => {
    const { api } = start();
    await loaded();
    await userEvent.click(screen.getByRole('button', { name: 'Employee' }));
    await userEvent.click(screen.getByRole('option', { name: /Olha Bila/ }));
    await waitFor(() =>
      expect(lastAsked(api)).toEqual({ view: 'month', date: '2026-01-01', employee_id: olha.id }),
    );
    expect(screen.queryByRole('heading', { name: 'Top employees' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Popular procedures' })).toBeInTheDocument();
  });

  it('keeps the period and employee of the address', async () => {
    const search = `?view=week&date=2025-12-31&employee_id=${olha.id}`;
    const { api } = start({ search });
    await loaded();
    expect(lastAsked(api)).toEqual({ view: 'week', date: '2025-12-29', employee_id: olha.id });
    expect(window.location.search).toBe(search);
  });

  it('shows everybody for an unknown employee in the address', async () => {
    const { api } = start({ search: '?employee_id=nobody' });
    await loaded();
    await waitFor(() => expect(window.location.search).toBe(''));
    expect(asked(api)).toEqual([{ view: 'month', date: '2026-01-01' }]);
  });

  it('offers no choice to a business with a single employee', async () => {
    start({ employees: [anna] });
    await loaded();
    expect(screen.queryByRole('button', { name: 'Employee' })).not.toBeInTheDocument();
  });
});

describe('access and states', () => {
  it('tells an employee that there is no access and asks for nothing', async () => {
    const { api } = start({ current: { ...business, my_role: 'EMPLOYEE' } });
    expect(await screen.findByRole('link', { name: business.name })).toHaveAttribute('href', url);
    expect(screen.queryByRole('heading', { name: 'Revenue' })).not.toBeInTheDocument();
    expect(asked(api)).toEqual([]);
  });

  it('offers to try again when the statistics cannot be loaded', async () => {
    const { api } = start({ statistics: new ApiError('Broken', { status: 500 }) });
    expect(await screen.findByText('The statistics could not be loaded.')).toBeInTheDocument();
    const before = asked(api).length;
    await userEvent.click(button('Try again'));
    await waitFor(() => expect(asked(api).length).toBeGreaterThan(before));
  });

  it('is shown in Ukrainian', async () => {
    start({ locale: 'ua' });
    expect(await screen.findByRole('heading', { name: 'Динаміка' })).toBeInTheDocument();
    expect(card('Дохід')).toHaveTextContent('Лише завершені візити.');
    expect(screen.getByText('3 візити')).toBeInTheDocument();
  });
});
