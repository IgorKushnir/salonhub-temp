import type { StaffAppointment, StaffEmployee } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { storeTokens } from '@/lib/api';
import { answer, business, workingHour } from '@/test/business';
import { authResult, renderApp } from '@/test/render';
import { anna as owner, ira as inactive, olha as stylist } from '@/test/staff';
import { manicure, NOW, paramsOf, pedicure, visit, visitAnswers } from '@/test/visits';
import { VisitCalendar } from './VisitCalendar';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));
vi.mock('next/navigation', () => import('@/test/search-params'));

// The browser is not where the business is: at NOW it is Thursday 8 January there, and Wednesday here.
process.env.TZ = 'America/New_York';

const url = `/businesses/${business.id}`;
const TODAY = '2026-01-08';
const anna = { ...owner, procedure_ids: [manicure.id] };
const olha = { ...stylist, weekly_hours: [], procedure_ids: [manicure.id, pedicure.id] };
const ira = { ...inactive, weekly_hours: [], procedure_ids: [manicure.id] };
const person = ({ id, first_name, last_name }: StaffEmployee) => ({ id, first_name, last_name });

const id = (n: number) => `3c4d5e6f-7a8b-4c9d-8e0f-${String(n).padStart(12, '0')}`;
/** A visit at a UTC time. Kyiv is two hours ahead in winter. */
const at = (
  n: number,
  starts_at: string,
  minutes = 60,
  { pause = 0, ...values }: Partial<StaffAppointment> & { pause?: number } = {},
): StaffAppointment => {
  const after = (more: number) => new Date(Date.parse(starts_at) + more * 60_000).toISOString();
  return {
    ...visit,
    id: id(n),
    starts_at: after(0),
    ends_at: after(minutes),
    buffer_end_at: after(minutes + pause),
    duration_min: minutes,
    buffer_after_min: pause,
    ...values,
  };
};
/** Today, 10:00 to 11:00 in Kyiv, by Olha. */
const ten = at(1, '2026-01-08T08:00:00Z');

interface Options {
  current?: typeof business;
  employees?: StaffEmployee[];
  visits?: StaffAppointment[];
  search?: string;
  locale?: 'en' | 'ua';
}

/** The API returns the visits that touch the dates, as the real one does. */
function calendarOf(visits: StaffAppointment[]) {
  return ({ from, to, employee_id }: { from: string; to: string; employee_id?: string }) =>
    visits.filter(
      (one) =>
        one.status !== 'CANCELLED' &&
        Date.parse(one.starts_at) < Date.parse(`${to}T22:00:00Z`) &&
        Date.parse(one.buffer_end_at) > Date.parse(`${from}T00:00:00Z`) - 2 * 3_600_000 &&
        (!employee_id || one.employee_id === employee_id),
    );
}
type Api = ReturnType<typeof renderApp>['api'];
function answerWith(
  get: Api['get'],
  { current = business, employees = [anna, ira, olha], visits = [ten] }: Options = {},
  calendar: (params: { from: string; to: string }) => unknown = calendarOf(visits),
) {
  answer(get, {
    ...visitAnswers({ current, visits }),
    [`${url}/employees`]: employees,
    [`${url}/employees/${anna.id}/busy-times`]: [],
    [`${url}/employees/${ira.id}/busy-times`]: [],
  });
  const rest = get.getMockImplementation()!;
  get.mockImplementation((address: string, config?: { params: { from: string; to: string } }) => {
    if (address !== `${url}/appointments/calendar`) return rest(address, config) as unknown;
    const result = calendar(config!.params);
    return result instanceof Error ? Promise.reject(result) : Promise.resolve(result);
  });
}
function start(options: Options = {}) {
  window.history.replaceState(null, '', `/calendar${options.search ?? ''}`);
  return renderApp(
    <VisitCalendar business_id={business.id} />,
    ({ get }) => answerWith(get, options),
    options.locale,
  );
}
async function open(options: Options = {}) {
  const app = start(options);
  await grid();
  return app;
}
const grid = (name = 'Calendar') => screen.findByRole('region', { name });
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));
const show = (name: 'Day' | 'Week') => userEvent.click(screen.getByRole('radio', { name }));
const title = () => screen.getByRole('heading', { level: 2 }).textContent;
const column = (key: string) => screen.getByTestId(`scheduler-column-${key}`);
const columns = () =>
  screen.getAllByTestId(/^scheduler-column-/).map((one) => one.dataset.testid!.slice(17));
const blocks = (inside: HTMLElement = document.body) =>
  within(inside).queryAllByRole('button', { name: /Olena Marchuk|Deleted client/ });
const employeeList = () => screen.queryByRole('button', { name: 'Employee' });
const pickEmployee = async (name: string | RegExp) => {
  await userEvent.click(employeeList()!);
  await userEvent.click(screen.getByRole('option', { name }));
};
/** 15 minutes are 24 px, and the grid starts at `from`. */
const top = (hour: number, from = 9) => `${(hour - from) * 96}px`;
const clickAt = (key: string, hour: number, from = 9) =>
  fireEvent.click(column(key), { clientY: (hour - from) * 96 + 1 });
const calls = (get: Api['get']) => paramsOf(get, 'appointments/calendar');
const search = () => window.location.search;
const comeBack = () => act(() => void window.dispatchEvent(new Event('visibilitychange')));

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  storeTokens(authResult.tokens);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('the day view', () => {
  it('opens on today of the business with a column for everybody who performs a procedure', async () => {
    expect(new Date(NOW).getDate()).toBe(7);
    const receptionist = { ...olha, id: id(90), procedure_ids: [] };
    const { api } = await open({ employees: [anna, ira, receptionist, olha] });
    expect(title()).toBe('Thursday, January 8, 2026');
    expect(columns()).toEqual([anna.id, olha.id]);
    expect(blocks(column(anna.id))).toEqual([]);
    const [block] = blocks(column(olha.id));
    expect(block).toHaveStyle({ top: top(10), height: '94px' });
    expect(calls(api.get)).toEqual([{ from: TODAY, to: TODAY }]);
    expect(search()).toBe('');
  });

  it('shows time, procedure, client and status, and names them for a screen reader', async () => {
    await open();
    const [block] = blocks();
    expect([...block!.children].map(({ textContent }) => textContent)).toEqual([
      '10:00 – 11:00',
      'Manicure',
      'Olena Marchuk',
      'Scheduled',
    ]);
    expect(block).toHaveAccessibleName(
      // `Intl` puts thin spaces around the dash.
      /^Jan 8, 2026, 10:00\s–\s11:00, Manicure, Olena Marchuk, Olha Bila, Scheduled$/,
    );
  });

  it('adds inactive and deleted employees who have a visit', async () => {
    const former = { id: id(91), first_name: 'Vira', last_name: 'Kit' };
    await open({
      visits: [
        at(1, '2026-01-08T08:00:00Z', 60, { employee_id: ira.id, employee: person(ira) }),
        at(2, '2026-01-08T08:00:00Z', 60, { employee_id: former.id, employee: former }),
      ],
    });
    expect(columns()).toEqual([anna.id, ira.id, olha.id, former.id]);
    expect(screen.getByText('Vira Kit')).toBeVisible();
    expect(blocks(column(former.id))).toHaveLength(1);
    // Neither can be booked, but their visits can be opened.
    clickAt(ira.id, 14);
    clickAt(former.id, 14);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await userEvent.click(blocks(column(former.id))[0]!);
    expect(await screen.findByRole('dialog', { name: /^Visit/ })).toBeVisible();
  });

  it('explains that nobody performs procedures', async () => {
    const employees = [owner, stylist];
    start({ employees, visits: [] });
    expect(await screen.findByText(/no active employee performs a procedure/)).toBeVisible();
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to procedures' })).toHaveAttribute(
      'href',
      `${url}/procedures`,
    );
    expect(screen.getByRole('link', { name: 'Go to employees' })).toHaveAttribute(
      'href',
      `${url}/employees`,
    );
  });

  it('explains it to an employee without links', async () => {
    const current = { ...business, my_role: 'EMPLOYEE' as const };
    start({ current, employees: [owner, stylist], visits: [] });
    expect(await screen.findByText(/no active employee performs a procedure/)).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Go to procedures' })).not.toBeInTheDocument();
  });
});

describe('the week view', () => {
  it('has seven days from Monday, also across two months', async () => {
    await open({ search: '?view=week&date=2026-12-31' });
    expect(columns()).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
    expect(title()).toMatch(/^December 28, 2026\s–\sJanuary 3, 2027$/);
    expect(screen.queryByTestId('scheduler-now')).not.toBeInTheDocument();
  });

  it('highlights today of the business', async () => {
    await open({ search: '?view=week' });
    expect(screen.getByRole('button', { current: 'date' })).toHaveAccessibleName(
      'Thursday, January 8, 2026',
    );
  });

  it('speaks the language of the page', async () => {
    start({ search: '?view=week', locale: 'ua' });
    await grid('Календар');
    expect(title()).toMatch(/січня/);
    expect(screen.getByRole('button', { name: /^Четвер, 8 січня 2026/ })).toBeVisible();
  });
});

describe('visits on the grid', () => {
  it('keep the start and the procedure of a short visit readable', async () => {
    await open({ visits: [at(1, '2026-01-08T08:00:00Z', 15)] });
    const [block] = blocks();
    expect(block).toHaveTextContent(/^10:00 Manicure$/);
    expect(block).toHaveAccessibleName(/10:00\s–\s10:15, Manicure, Olena Marchuk.*Scheduled/);
  });

  it('show the pause apart from the visit', async () => {
    await open({ visits: [at(1, '2026-01-08T08:00:00Z', 60, { pause: 10 })] });
    expect(blocks()[0]).toHaveStyle({ height: '94px' });
    expect(screen.getByTestId('scheduler-pause')).toHaveStyle({ top: top(11), height: '16px' });
  });

  it('are split at midnight, and both parts open the same visit', async () => {
    const late = at(1, '2026-01-07T21:30:00Z');
    const { api } = await open({ visits: [late], search: '?view=week&employee_id=' + olha.id });
    const [first] = blocks(column('2026-01-07'));
    const [second] = blocks(column('2026-01-08'));
    expect(first).toHaveStyle({ top: top(23.5, 0), height: '46px' });
    expect(second).toHaveStyle({ top: '0px', height: '46px' });
    expect(blocks()).toHaveLength(2);
    for (const part of [first!, second!]) {
      api.get.mockClear();
      await userEvent.click(part);
      await screen.findByText(/^Recorded by/);
      expect(api.get).toHaveBeenCalledWith(`${url}/appointments/${late.id}`);
      await press('Close');
    }
  });

  it('show only the pause on a day that only the pause reaches', async () => {
    // 22:00 to 23:30 of the day before, and a pause of an hour.
    await open({ visits: [at(1, '2026-01-07T20:00:00Z', 90, { pause: 60 })] });
    expect(blocks()).toEqual([]);
    expect(screen.getByTestId('scheduler-pause')).toHaveStyle({ top: '0px', height: '48px' });
  });

  it('keep their height when clocks go back', async () => {
    await open({ visits: [at(1, '2026-10-25T00:30:00Z')], search: '?date=2026-10-25' });
    expect(blocks()[0]).toHaveStyle({ top: top(3.5, 3), height: '94px' });
  });

  it('look different by status and hide the name of a deleted client', async () => {
    const client = { ...visit.client, is_deleted: true };
    await open({
      visits: [
        at(1, '2026-01-08T08:00:00Z'),
        at(2, '2026-01-08T10:00:00Z', 60, { status: 'COMPLETED' }),
        at(3, '2026-01-08T12:00:00Z', 60, { status: 'NO_SHOW', client }),
      ],
    });
    const all = blocks();
    expect(all.map((one) => one.lastChild?.textContent)).toEqual([
      'Scheduled',
      'Completed',
      'No-show',
    ]);
    expect(new Set(all.map((one) => one.className)).size).toBe(3);
    expect(all[2]).toHaveTextContent('Deleted client');
  });
});

describe('working time', () => {
  const weekday = [1, 2, 3, 4, 5].map((day) => workingHour(day, '09:00', '19:00'));
  const open_nine_to_seven = { ...business, working_hours: weekday };
  const works = (start: string, end: string) => ({
    ...olha,
    weekly_hours: [4, 5].map((day) => ({ weekday: day, start, end })),
  });
  const shades = (key: string) => within(column(key)).queryAllByTestId('scheduler-shaded');

  it('shades what is outside of a shorter day', async () => {
    await open({ current: open_nine_to_seven, employees: [anna, works('12:00', '18:00')] });
    const [morning, evening] = shades(olha.id);
    expect(morning).toHaveStyle({ top: '0px', height: '288px' });
    expect(evening).toHaveStyle({ top: top(18), height: '96px' });
    expect(shades(anna.id)).toEqual([]);
  });

  it('names a day off and still shows and takes visits on it', async () => {
    await open({
      current: open_nine_to_seven,
      employees: [anna, works('12:00', '18:00')],
      // Wednesday.
      visits: [at(1, '2026-01-07T08:00:00Z')],
      search: `?view=week&employee_id=${olha.id}`,
    });
    expect(screen.getAllByText('Day off')).toHaveLength(5);
    expect(blocks(column('2026-01-07'))).toHaveLength(1);
    // The visit makes the grid start at 10:00.
    clickAt('2026-01-10', 12, 10);
    expect(await screen.findByRole('dialog', { name: 'New visit' })).toBeVisible();
    expect(await screen.findByRole('textbox', { name: 'Date' })).toHaveValue('10/01/2026');
    expect(screen.getByRole('button', { name: 'Time' })).toHaveTextContent('12:00');
  });

  it('starts earlier for a visit before opening', async () => {
    await open({ current: open_nine_to_seven, visits: [at(1, '2026-01-08T05:30:00Z')] });
    expect(screen.getByText('07:00')).toBeInTheDocument();
    expect(screen.queryByText('06:30')).not.toBeInTheDocument();
    expect(blocks()[0]).toHaveStyle({ top: top(7.5, 7) });
  });

  it('is 09:00 to 19:00 without shading when nothing is saved', async () => {
    await open({ visits: [] });
    expect(screen.getByText('09:00')).toBeInTheDocument();
    expect(screen.getByText('18:30')).toBeInTheDocument();
    expect(screen.queryByText('08:30')).not.toBeInTheDocument();
    expect(screen.queryByText('19:00')).not.toBeInTheDocument();
    expect(screen.queryByTestId('scheduler-shaded')).not.toBeInTheDocument();
  });
});

describe('the current time', () => {
  it('is a line that moves while the page is open', async () => {
    vi.useFakeTimers({ now: new Date('2026-01-08T10:00:00Z') });
    start();
    await act(() => vi.advanceTimersByTimeAsync(100));
    const line = () => within(column(olha.id)).getByTestId('scheduler-now');
    expect(line()).toHaveStyle({ top: top(12) });
    await act(() => vi.advanceTimersByTimeAsync(10 * 60_000));
    expect(line()).toHaveStyle({ top: `${3 * 96 + 16}px` });
  });

  it('is only on today', async () => {
    vi.setSystemTime('2026-01-08T10:00:00Z');
    await open({ search: '?view=week' });
    expect(within(column(TODAY)).getByTestId('scheduler-now')).toBeInTheDocument();
    expect(screen.getAllByTestId('scheduler-now')).toHaveLength(1);
    await press('Next week');
    await grid();
    expect(screen.queryByTestId('scheduler-now')).not.toBeInTheDocument();
  });
});

describe('moving between dates', () => {
  it('goes by one day', async () => {
    await open({ search: '?date=2026-12-31' });
    await press('Next day');
    expect(title()).toBe('Friday, January 1, 2027');
    await press('Previous day');
    await press('Previous day');
    expect(title()).toBe('Wednesday, December 30, 2026');
  });

  it('goes by seven days in the week view, and back to today in the same view', async () => {
    await open({ search: '?view=week&date=2026-12-24' });
    expect(title()).toMatch(/^December 21\s–\s27, 2026$/);
    await press('Next week');
    expect(title()).toMatch(/^December 28, 2026\s–\sJanuary 3, 2027$/);
    await press('Today');
    expect(title()).toMatch(/^January 5\s–\s11, 2026$/);
    expect(search()).toBe('?view=week');
  });

  it('picks a date from the title', async () => {
    await open();
    await press('Thursday, January 8, 2026');
    const picker = screen.getByRole('dialog');
    expect(within(picker).getByRole('button', { current: 'date' })).toHaveAccessibleName(
      'Thursday, January 8, 2026',
    );
    await userEvent.click(
      within(picker).getByRole('button', { name: 'Tuesday, January 20, 2026' }),
    );
    expect(title()).toBe('Tuesday, January 20, 2026');
    await show('Week');
    await press(/^January 19/);
    await press('Friday, January 30, 2026');
    expect(title()).toMatch(/^January 26\s–\sFebruary 1, 2026$/);
  });
});

describe('switching the view and the employee', () => {
  it('keeps the date and the chosen employee', async () => {
    const { api } = await open({ search: `?date=2026-01-15&employee_id=${olha.id}` });
    expect(columns()).toEqual([olha.id]);
    await show('Week');
    await grid();
    expect(columns()[0]).toBe('2026-01-12');
    expect(employeeList()).toHaveTextContent('Olha Bila');
    expect(calls(api.get).at(-1)).toEqual({
      from: '2026-01-12',
      to: '2026-01-18',
      employee_id: olha.id,
    });
  });

  it('shows the first who performs a procedure when nobody was chosen', async () => {
    await open({ employees: [owner, ira, olha] });
    expect(employeeList()).toHaveTextContent('All employees');
    await show('Week');
    expect(employeeList()).toHaveTextContent('Olha Bila');
    await userEvent.click(employeeList()!);
    expect(screen.queryByRole('option', { name: 'All employees' })).not.toBeInTheDocument();
  });

  it('opens the week from the name of an employee, and a day from its heading', async () => {
    await open();
    await press('Olha Bila: open the week');
    expect(columns()).toHaveLength(7);
    expect(employeeList()).toHaveTextContent('Olha Bila');
    await press('Tuesday, January 6, 2026');
    expect(title()).toBe('Tuesday, January 6, 2026');
    await grid();
    expect(columns()).toEqual([olha.id]);
  });

  it('offers inactive employees, marked, and shows their visits', async () => {
    await open({
      visits: [at(1, '2026-01-08T08:00:00Z', 60, { employee_id: ira.id, employee: person(ira) })],
      search: `?employee_id=${anna.id}`,
    });
    expect(blocks()).toEqual([]);
    await pickEmployee('Ira Chorna Inactive');
    await grid();
    expect(columns()).toEqual([ira.id]);
    expect(blocks()).toHaveLength(1);
    await pickEmployee('All employees');
    await waitFor(() => expect(columns()).toHaveLength(3));
  });

  it('has no choice in a business with one employee', async () => {
    await open({ employees: [anna], visits: [] });
    expect(employeeList()).not.toBeInTheDocument();
    expect(columns()).toEqual([anna.id]);
    await show('Week');
    await grid();
    expect(employeeList()).not.toBeInTheDocument();
    expect(columns()).toHaveLength(7);
  });
});

describe('the address', () => {
  const week = `?view=week&date=2026-02-05&employee_id=${olha.id}`;

  it('brings back the same view, date and employee', async () => {
    await open({ search: week });
    expect(columns()[0]).toBe('2026-02-02');
    expect(employeeList()).toHaveTextContent('Olha Bila');
    expect(search()).toBe(week);
  });

  it('is a step of the history for each move', async () => {
    await open({ search: '?view=week' });
    await press('Next week');
    await press('Next week');
    expect(title()).toMatch(/^January 19/);
    act(() => window.history.back());
    await waitFor(() => expect(title()).toMatch(/^January 12/));
  });

  it('replaces wrong values without an error or a step', async () => {
    const before = window.history.length;
    await open({ search: `?view=year&date=2026-02-31&employee_id=${id(99)}` });
    expect(title()).toBe('Thursday, January 8, 2026');
    expect(columns()).toEqual([anna.id, olha.id]);
    expect(search()).toBe('');
    expect(window.history.length).toBe(before);
  });
});

describe('as an employee', () => {
  // The signed-in user is Anna.
  const current = { ...business, my_role: 'EMPLOYEE' as const };

  it('shows only the own column, also with a link that names a colleague', async () => {
    const { api } = await open({ current, search: `?employee_id=${olha.id}` });
    expect(columns()).toEqual([anna.id]);
    expect(employeeList()).not.toBeInTheDocument();
    expect(search()).toBe('');
    await press('Anna Koval: open the week');
    await grid();
    expect(columns()).toHaveLength(7);
    for (const params of calls(api.get)) expect(params.employee_id).toBe(anna.id);
  });
});

describe('starting a visit', () => {
  const form = async () => {
    const dialog = await screen.findByRole('dialog', { name: 'New visit' });
    await within(dialog).findByRole('textbox', { name: 'Date' });
    const text = (name: string) => within(dialog).getByRole('button', { name }).textContent;
    return {
      employee: text('Employee'),
      time: text('Time'),
      date: within(dialog).getByRole<HTMLInputElement>('textbox', { name: 'Date' }).value,
    };
  };
  const pick = async (name: string, option: string | RegExp) => {
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name }));
    await userEvent.click(await within(dialog).findByRole('option', { name: option }));
  };
  const time = () => screen.getByRole('button', { name: 'Time' });

  it('takes the employee, the date and the quarter that was clicked', async () => {
    await open({ search: '?date=2026-01-09' });
    clickAt(olha.id, 15.3);
    expect(await form()).toEqual({ employee: 'Olha Bila', time: '15:15', date: '09/01/2026' });
    // Nothing was typed, so nothing is asked.
    await press('Close');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('chooses the time once the visit fits, and shows the saved visit in its place', async () => {
    const { api } = await open();
    clickAt(olha.id, 15);
    await form();
    await pick('Procedure', /^Manicure/);
    await waitFor(() => expect(time()).toHaveTextContent('15:00'));
    await userEvent.type(screen.getByRole('combobox', { name: 'Client' }), 'mar');
    await userEvent.click(await screen.findByRole('option', { name: /Olena Marchuk/ }));
    const saved = at(2, '2026-01-08T13:00:00Z');
    api.post.mockImplementation(() => {
      answerWith(api.get, { visits: [ten, saved] });
      return Promise.resolve(saved);
    });
    await press('Record the visit');
    expect(api.post).toHaveBeenCalledExactlyOnceWith(
      `${url}/appointments`,
      expect.objectContaining({ employee_id: olha.id, starts_at: '2026-01-08T13:00:00.000Z' }),
    );
    await waitFor(() => expect(blocks(column(olha.id))).toHaveLength(2));
    expect(blocks()[1]).toHaveStyle({ top: top(15) });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  }, 15_000);

  it('says that the time does not fit, and forgets it after another choice', async () => {
    const { api } = await open({ visits: [at(1, '2026-01-08T13:30:00Z')] });
    clickAt(olha.id, 15);
    await form();
    await pick('Procedure', /^Manicure/);
    const message = '15:00 is not free for this procedure. Choose another time';
    expect(await screen.findByText(message)).toBeVisible();
    expect(time()).toHaveTextContent('Choose');
    await press('Record the visit');
    expect(api.post).not.toHaveBeenCalled();
    expect(screen.getByText(message)).toBeVisible();
    await pick('Time', '14:30');
    expect(screen.queryByText(message)).not.toBeInTheDocument();
    expect(time()).toHaveTextContent('14:30');
    // It is an ordinary choice now.
    await pick('Procedure', /^Pedicure/);
    expect(
      await screen.findByText('The chosen time is not free. Choose another one'),
    ).toBeVisible();
  }, 15_000);

  it('tries the time again for another date or employee', async () => {
    await open({ visits: [at(1, '2026-01-08T13:30:00Z')] });
    clickAt(olha.id, 15);
    await form();
    await pick('Procedure', /^Manicure/);
    await screen.findByText(/^15:00 is not free/);
    await pick('Employee', 'Anna Koval');
    await waitFor(() => expect(time()).toHaveTextContent('15:00'));
    await pick('Employee', /^Olha Bila/);
    await screen.findByText(/^15:00 is not free/);
    const date = screen.getByRole('textbox', { name: 'Date' });
    await userEvent.clear(date);
    await userEvent.type(date, '09012026');
    await waitFor(() => expect(time()).toHaveTextContent('15:00'));
    expect(screen.queryByText(/^15:00 is not free/)).not.toBeInTheDocument();
  }, 15_000);

  it('keeps the time when the same date is picked again', async () => {
    await open();
    clickAt(olha.id, 15);
    await form();
    await pick('Procedure', /^Manicure/);
    await waitFor(() => expect(time()).toHaveTextContent('15:00'));
    const dialog = screen.getByRole('dialog', { name: 'New visit' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Open calendar' }));
    await userEvent.click(within(dialog).getByRole('button', { name: /January 8, 2026/ }));
    expect(screen.getByRole('textbox', { name: 'Date' })).toHaveValue('08/01/2026');
    expect(time()).toHaveTextContent('15:00');
  }, 15_000);

  it('takes only the date from the button while all employees are shown', async () => {
    await open({ search: '?date=2026-12-31' });
    screen.getByRole('button', { name: 'New visit' }).focus();
    await userEvent.keyboard('{Enter}');
    expect(await form()).toEqual({ employee: 'Choose', time: 'Choose', date: '31/12/2026' });
  });

  it.each([
    ['today in the current week', '?view=week', '08/01/2026'],
    ['Monday in another week', '?view=week&date=2026-01-15', '12/01/2026'],
  ])('takes the shown employee and %s', async (_, address, date) => {
    await open({ search: `${address}&employee_id=${olha.id}` });
    await press('New visit');
    expect(await form()).toEqual({ employee: 'Olha Bila', time: 'Choose', date });
  });

  it('leaves the employee open when the shown one is inactive', async () => {
    await open({ search: `?employee_id=${ira.id}` });
    await press('New visit');
    expect((await form()).employee).toBe('Choose');
  });
});

describe('an opened visit', () => {
  const openVisit = async (options: Options = {}) => {
    const app = await open(options);
    await userEvent.click(blocks()[0]!);
    await screen.findByText(/^Recorded by/);
    return app;
  };

  it('is the one that was clicked, and no new one is started', async () => {
    await openVisit();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.getByRole('dialog')).toHaveTextContent('Scheduled');
    expect(screen.getByRole('combobox', { name: 'Client' })).toHaveValue('Olena Marchuk');
  });

  it('leaves its place when it moves to another day', async () => {
    const { api } = await openVisit();
    const moved = at(1, '2026-01-09T08:00:00Z');
    api.patch.mockImplementation(() => {
      answerWith(api.get, { visits: [moved] });
      return Promise.resolve(moved);
    });
    const date = screen.getByRole('textbox', { name: 'Date' });
    await userEvent.clear(date);
    await userEvent.type(date, '09012026');
    await press('Save');
    await waitFor(() => expect(blocks()).toEqual([]));
    expect(title()).toBe('Thursday, January 8, 2026');
    await press('Next day');
    await waitFor(() => expect(blocks()).toHaveLength(1));
  });

  it('disappears when it is cancelled, and its time is free', async () => {
    const { api } = await openVisit();
    const cancelled = { ...ten, status: 'CANCELLED' as const };
    api.patch.mockImplementation(() => {
      answerWith(api.get, { visits: [cancelled] });
      return Promise.resolve(cancelled);
    });
    await press('Cancel the visit');
    const [, confirm] = screen.getAllByRole('button', { name: 'Cancel the visit' });
    await userEvent.click(confirm!);
    await waitFor(() => expect(blocks()).toEqual([]));
    clickAt(olha.id, 10);
    expect(await screen.findByRole('dialog', { name: 'New visit' })).toBeVisible();
  });

  it('stays in place and looks completed', async () => {
    vi.setSystemTime('2026-01-08T10:00:00Z');
    const { api } = await openVisit();
    const before = blocks()[0]!.className;
    const completed = { ...ten, status: 'COMPLETED' as const };
    api.patch.mockImplementation(() => {
      answerWith(api.get, { visits: [completed] });
      return Promise.resolve(completed);
    });
    await press('Complete');
    await waitFor(() => expect(blocks()[0]).toHaveTextContent('Completed'));
    expect(blocks()[0]).toHaveStyle({ top: top(10) });
    expect(blocks()[0]!.className).not.toBe(before);
  });
});

describe('loading', () => {
  it('offers to try again instead of an empty grid', async () => {
    const { api } = renderApp(<VisitCalendar business_id={business.id} />, ({ get }) => {
      window.history.replaceState(null, '', '/calendar');
      answerWith(get, {}, () => new ApiError('Network Error'));
    });
    expect(await screen.findByText('Could not load the visits')).toBeVisible();
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next day' })).toBeEnabled();
    answerWith(api.get);
    await press('Try again');
    await grid();
    expect(blocks()).toHaveLength(1);
  });

  it('hides the previous week while the next one loads', async () => {
    const { api } = await open({ search: `?view=week&employee_id=${olha.id}` });
    expect(blocks()).toHaveLength(1);
    let finish: (visits: StaffAppointment[]) => void = () => {};
    answerWith(api.get, {}, () => new Promise<StaffAppointment[]>((resolve) => (finish = resolve)));
    await press('Next week');
    expect(screen.getByRole('status')).toHaveTextContent('Loading the visits');
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(blocks()).toEqual([]);
    await act(async () => finish([]));
    await grid();
  });

  it('asks again after five minutes, not earlier, and keeps an open form', async () => {
    vi.useFakeTimers({ now: NOW });
    const { api } = start();
    const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
    await pass(100);
    clickAt(olha.id, 15);
    await pass(100);
    const comment = () => screen.getByRole('textbox', { name: /^Comment/ });
    fireEvent.change(comment(), { target: { value: 'Likes tea' } });
    answerWith(api.get, { visits: [ten, at(2, '2026-01-08T10:00:00Z')] });
    await pass(5 * 60_000 - 1000);
    expect(calls(api.get)).toHaveLength(1);
    await pass(2000);
    expect(calls(api.get)).toHaveLength(2);
    expect(within(column(olha.id)).getAllByText('Manicure')).toHaveLength(2);
    expect(comment()).toHaveValue('Likes tea');
    expect(screen.getByRole('button', { name: 'Time' })).toHaveTextContent('15:00');
  });

  it('gets to know an employee who was added while the page was open', async () => {
    vi.useFakeTimers({ now: NOW });
    const { api } = start();
    const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
    await pass(100);
    const added = { ...olha, id: id(92), first_name: 'Nina', last_name: 'Lys' };
    const theirs = at(2, '2026-01-08T10:00:00Z', 60, {
      employee_id: added.id,
      employee: person(added),
    });
    answerWith(api.get, { employees: [anna, ira, olha, added], visits: [ten, theirs] });
    await pass(5 * 60_000);
    await pass(100);
    expect(columns()).toContain(added.id);
    expect(screen.queryByText('Inactive')).not.toBeInTheDocument();
    clickAt(added.id, 15);
    await pass(100);
    expect(screen.getByRole('dialog', { name: 'New visit' })).toBeVisible();
  });

  it('refreshes when the user returns, and keeps the visits when that fails', async () => {
    const { api } = await open();
    answerWith(api.get, {}, () => new ApiError('Network Error'));
    comeBack();
    expect(await screen.findByText(/They may be out of date/)).toBeVisible();
    expect(blocks()).toHaveLength(1);
    answerWith(api.get, { visits: [ten, at(2, '2026-01-08T10:00:00Z')] });
    comeBack();
    await waitFor(() => expect(blocks()).toHaveLength(2));
    expect(screen.queryByText(/They may be out of date/)).not.toBeInTheDocument();
  });
});
