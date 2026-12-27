import type { BookingOptions, FreeDay } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTokens, storeTokens } from '@/lib/api';
import {
  answerFreeTimes,
  at,
  bookedVisit,
  bookingUrl,
  freeDay,
  iryna,
  maria,
  NOW,
  olha,
  options,
  TODAY,
  TOMORROW,
} from '@/test/booking';
import { router } from '@/test/navigation';
import { authResult, renderApp, user as account } from '@/test/render';
import { findToast, toasts } from '@/test/toasts';
import { BookingPage } from './BookingPage';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));
vi.mock('next/navigation', () => import('@/test/search-params'));

// The browser is not where the business is: it is still night there.
process.env.TZ = 'America/New_York';

const days = [
  freeDay(TOMORROW, '10:00', '12:00', '17:00'),
  freeDay('2026-01-08', '09:00'),
  freeDay('2026-02-10', '10:00'),
];
const TEN = at(TOMORROW, '10:00');
const chosen = (step = '') =>
  `?${new URLSearchParams({ employee: olha.id, starts_at: TEN, ...(step ? { step } : {}) }).toString()}`;

interface Start {
  search?: string;
  given?: Partial<BookingOptions>;
  free?: Record<string, FreeDay[]>;
  locale?: 'en' | 'ua';
  prepare?: (api: ReturnType<typeof renderApp>['api']) => void;
}
let free: Record<string, FreeDay[]>;
function start({ search = '', given = {}, free: some, locale, prepare }: Start = {}) {
  free = some ?? { [olha.id]: days };
  window.history.replaceState(null, '', `/book${search}`);
  return renderApp(
    <BookingPage options={{ ...options, ...given }} />,
    (api) => {
      answerFreeTimes(api.get, free, { '/users/me': account });
      prepare?.(api);
    },
    locale,
  );
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const radio = (name: string | RegExp) => screen.getByRole('radio', { name });
const summary = () => within(screen.getByRole('region', { name: 'Your visit' }));
const query = () => new URLSearchParams(window.location.search);
const dayButton = (name: RegExp) => button(name);
const tuesday = /January 6, 2026/;
const isFree = async (name = tuesday) =>
  waitFor(() => expect(dayButton(name)).not.toHaveAttribute('aria-disabled'));
const refusal = (status: number | null, code: string, data?: object) =>
  new ApiError('x', { status, code, data });
const toContacts = async () => {
  await waitFor(() => expect(radio('10:00')).toBeChecked());
  await userEvent.click(button('Continue'));
};

/** An answer that comes when the test says so. */
function later<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const answer = new Promise<T>((...both) => ([resolve, reject] = both));
  return { answer, resolve, reject };
}

beforeEach(() => vi.useFakeTimers({ now: NOW, toFake: ['Date'] }));
afterEach(() => {
  vi.useRealTimers();
  clearTokens();
});

describe('choosing', () => {
  it('shows employees, days and what will be booked', async () => {
    const { api } = start({ given: { employees: [olha, iryna, maria] } });
    expect(screen.getByRole('radiogroup', { name: 'Choose an employee' })).toBeVisible();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('note')).toHaveTextContent('Choose an employee to see');
    expect(dayButton(tuesday)).toHaveAttribute('aria-disabled', 'true');
    expect(summary().getByText('Nails by Anna')).toBeVisible();
    expect(summary().getByText('Main 1, Kyiv')).toBeVisible();
    expect(summary().getByText('+380441234567')).toHaveAttribute('href', 'tel:+380441234567');
    expect(summary().getByText('Manicure')).toBeVisible();
    // They ask different prices.
    expect(summary().getByText('from 800.00 UAH')).toBeVisible();
    expect(api.get).not.toHaveBeenCalled();
    await userEvent.click(button('Continue'));
    expect(screen.getByRole('radiogroup')).toHaveAccessibleDescription('Choose an employee');
  });

  it('names no price before a choice between a free and a paid one', () => {
    const free_one = { ...iryna, price: null, price_type: 'FREE' as const };
    start({ given: { employees: [olha, free_one] } });
    expect(summary().getByText('The price depends on the employee')).toBeVisible();
  });

  it('chooses the only employee and shows their free days', async () => {
    const { api } = start();
    expect(radio('Olha Bondar')).toBeChecked();
    await isFree();
    for (const date of [/January 5, 2026/, /January 7, 2026/, /January 4, 2026/]) {
      expect(dayButton(date)).toHaveAttribute('aria-disabled', 'true');
    }
    expect(api.get).toHaveBeenCalledWith(`${bookingUrl}/free-times`, {
      params: { employee_id: olha.id, from: TODAY, to: '2026-02-08' },
    });
    expect(button('Previous month')).toBeDisabled();
  });

  it('shows the price and duration of the chosen employee', async () => {
    start({ given: { employees: [olha, iryna] }, free: { [iryna.id]: days } });
    await userEvent.click(radio('Iryna Melnyk'));
    expect(summary().getByText('1000.00 UAH')).toBeVisible();
    expect(summary().getByText('1 hour 30 min')).toBeVisible();
    await isFree();
    await userEvent.click(dayButton(tuesday));
    await userEvent.click(radio('10:00'));
    expect(summary().getByText('Tuesday, January 6, 2026')).toBeVisible();
    expect(summary().getByText('10:00–11:30')).toBeVisible();
  });

  it('keeps the time for another employee only if they are free then', async () => {
    start({
      search: chosen(),
      given: { employees: [olha, iryna, maria] },
      free: {
        [olha.id]: days,
        [maria.id]: days,
        [iryna.id]: [freeDay(TOMORROW, '12:00')],
      },
    });
    await waitFor(() => expect(radio('10:00')).toBeChecked());
    await userEvent.click(radio('Maria Bondar'));
    await waitFor(() => expect(radio('10:00')).toBeChecked());
    await userEvent.click(radio('Iryna Melnyk'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Iryna Melnyk is not free');
    expect(radio('12:00')).not.toBeChecked();
    expect(summary().queryByText(/10:00/)).not.toBeInTheDocument();
    await userEvent.click(radio('12:00'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('groups the times of a day on the clock of the business, and names its zone', async () => {
    start();
    await isFree();
    await userEvent.click(dayButton(tuesday));
    const group = (name: string) => within(screen.getByRole('group', { name }));
    expect(group('Morning').getByRole('radio', { name: '10:00' })).toBeVisible();
    expect(group('Day').getByRole('radio', { name: '12:00' })).toBeVisible();
    expect(group('Evening').getByRole('radio', { name: '17:00' })).toBeVisible();
    expect(screen.getByText(/time zone of the salon: Europe\/Kyiv/)).toBeVisible();
    await userEvent.click(dayButton(/January 8, 2026/));
    expect(screen.queryByRole('group', { name: 'Day' })).not.toBeInTheDocument();
  });

  it('has no note about the zone where the clocks are the same', async () => {
    start({ given: { business: { ...options.business, timezone: 'America/Toronto' } } });
    await isFree();
    await userEvent.click(dayButton(tuesday));
    expect(await screen.findByRole('group', { name: 'Morning' })).toBeVisible();
    expect(screen.queryByText(/time zone/)).not.toBeInTheDocument();
  });

  it('clears the time with another day, and asks for one before continuing', async () => {
    start({ search: chosen() });
    await waitFor(() => expect(radio('10:00')).toBeChecked());
    await userEvent.click(dayButton(/January 8, 2026/));
    expect(radio('09:00')).not.toBeChecked();
    expect(query().has('starts_at')).toBe(false);
    await userEvent.click(button('Continue'));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a day and a time');
    expect(query().has('step')).toBe(false);
    await userEvent.click(radio('09:00'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('works with the keyboard only', async () => {
    start({ given: { employees: [olha, iryna] }, free: { [olha.id]: days, [iryna.id]: days } });
    radio('Olha Bondar').focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(radio('Iryna Melnyk')).toBeChecked();
    await isFree();
    dayButton(tuesday).focus();
    await userEvent.keyboard('{Enter}');
    radio('10:00').focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(radio('12:00')).toBeChecked();
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByRole('heading', { name: 'Your contacts' })).toHaveFocus();
  });
});

describe('months without free times', () => {
  it('offers the next month while it can be booked', async () => {
    start({ free: { [olha.id]: [freeDay('2026-02-10', '10:00')] } });
    expect(await screen.findByText('There are no free times this month')).toBeVisible();
    await userEvent.click(button('Show the next month'));
    expect(screen.getByText('February 2026')).toBeVisible();
    await isFree(/February 10, 2026/);
    // 40 days from today is in February.
    expect(button('Next month')).toBeDisabled();
    expect(screen.queryByText(/no free times/)).not.toBeInTheDocument();
  });

  it.each([
    [options.business.phones, 2],
    [[], 0],
  ])('shows the phones in the last month: %o', async (phones, count) => {
    start({ free: {}, given: { business: { ...options.business, phones } } });
    await userEvent.click(await screen.findByRole('button', { name: 'Show the next month' }));
    expect(await screen.findByText(/later dates cannot be booked yet/)).toBeVisible();
    // Here and in the summary.
    expect(screen.queryAllByRole('link', { name: '+380441234567' })).toHaveLength(count);
    expect(screen.queryByRole('button', { name: 'Show the next month' })).not.toBeInTheDocument();
  });

  it('is an error, not "nothing free", when the times cannot be loaded', async () => {
    const { api } = start({
      prepare: ({ get }) => get.mockRejectedValueOnce(refusal(null, 'ERR_NETWORK')),
    });
    expect(await screen.findByText('Could not load the free times')).toBeVisible();
    expect(screen.queryByText(/no free times/)).not.toBeInTheDocument();
    await userEvent.click(button(/Try again|Retry/));
    await isFree();
    expect(api.get).toHaveBeenCalledTimes(2);
  });
});

describe('the address', () => {
  it('restores the choice', async () => {
    start({ search: chosen() });
    await waitFor(() => expect(radio('10:00')).toBeChecked());
    expect(dayButton(tuesday)).toHaveAttribute('aria-pressed', 'true');
    expect(summary().getByText('10:00–11:00')).toBeVisible();
  });

  it('says that the time of the address is taken', async () => {
    const taken = [freeDay(TOMORROW, '12:00')];
    start({ search: chosen('contacts'), free: { [olha.id]: taken } });
    expect(await screen.findByRole('alert')).toHaveTextContent('no longer free');
    expect(radio('12:00')).toBeVisible();
    expect(query().has('step')).toBe(false);
    expect(toasts('error')).toEqual([]);
  });

  it.each(['2026-01-04T08:00:00.000Z', '2027-01-04T08:00:00.000Z'])(
    'treats a time that can never be booked as taken: %s',
    async (starts_at) => {
      start({ search: `?employee=${olha.id}&starts_at=${starts_at}` });
      expect(await screen.findByRole('alert')).toHaveTextContent('no longer free');
      await isFree();
    },
  );

  it('ignores wrong values', async () => {
    start({ search: '?employee=x&starts_at=yesterday&step=contacts' });
    await isFree();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Your contacts' })).not.toBeInTheDocument();
  });

  it('returns with "Back" to the choice, with everything still chosen', async () => {
    start({ search: chosen() });
    await toContacts();
    expect(query().get('step')).toBe('contacts');
    act(() => window.history.back());
    await waitFor(() => expect(radio('10:00')).toBeChecked());
    await toContacts();
    await userEvent.click(button('Change the time'));
    expect(radio('10:00')).toBeChecked();
  });
});

describe('with an account', () => {
  beforeEach(() => storeTokens(authResult.tokens));

  it('shows the contacts and books at once', async () => {
    const { api } = start({
      search: chosen('contacts'),
      prepare: ({ post }) => post.mockResolvedValue(bookedVisit(TEN, { price: 90000 })),
    });
    expect(await screen.findByText('Anna Koval')).toBeVisible();
    expect(screen.getByText('+380501234567')).toBeVisible();
    expect(screen.getByText('anna@example.com')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Log in' })).not.toBeInTheDocument();
    await userEvent.dblClick(button('Book the visit'));

    expect(await screen.findByRole('heading', { name: 'Your visit is booked' })).toHaveFocus();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post).toHaveBeenCalledWith('/bookings', {
      business_id: options.business.id,
      employee_id: olha.id,
      procedure_id: options.procedure.id,
      starts_at: TEN,
    });
    // The stored price, not the one that was shown.
    for (const text of [
      'Nails by Anna',
      'Main 1, Kyiv',
      '+380441234567',
      'Manicure',
      '900.00 UAH',
      'Olha Bondar',
      'Tuesday, January 6, 2026',
      '10:00–11:00',
    ]) {
      expect(summary().getByText(text)).toBeVisible();
    }
    expect(screen.getByText(/contact the salon/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'My visits' })).toHaveAttribute('href', '/visits');
    expect(query().has('starts_at')).toBe(false);
    expect(query().has('step')).toBe(false);
  });

  it('has no phones in the confirmation of a business without them', async () => {
    start({
      search: chosen('contacts'),
      given: { business: { ...options.business, phones: [] } },
      prepare: ({ post }) => post.mockResolvedValue(bookedVisit(TEN)),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Book the visit' }));
    await screen.findByRole('heading', { name: 'Your visit is booked' });
    expect(screen.queryByText('Phones')).not.toBeInTheDocument();
  });

  it('starts anew with "Back" after a booking', async () => {
    const { api } = start({
      search: chosen(),
      prepare: ({ post }) =>
        post.mockImplementation(() => {
          free[olha.id] = [freeDay(TOMORROW, '12:00')];
          return Promise.resolve(bookedVisit(TEN));
        }),
    });
    await toContacts();
    await userEvent.click(await screen.findByRole('button', { name: 'Book the visit' }));
    await screen.findByRole('heading', { name: 'Your visit is booked' });
    act(() => window.history.back());
    expect(await screen.findByRole('radiogroup', { name: 'Choose an employee' })).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { checked: true, name: '10:00' })).not.toBeInTheDocument();
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it('confirms the visit also when the client has left the step before the answer', async () => {
    const { answer, resolve } = later<unknown>();
    start({
      search: chosen('contacts'),
      prepare: ({ post }) => post.mockReturnValue(answer),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Book the visit' }));
    await userEvent.click(button('Change the time'));
    expect(radio('10:00')).toBeChecked();
    await act(async () => resolve(bookedVisit(TEN)));
    expect(await screen.findByRole('heading', { name: 'Your visit is booked' })).toHaveFocus();
  });

  it('keeps a time that was chosen before the refusal of the earlier one came', async () => {
    const { answer, reject } = later<unknown>();
    start({
      search: chosen('contacts'),
      prepare: ({ post }) => post.mockReturnValue(answer),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Book the visit' }));
    await userEvent.click(button('Change the time'));
    await userEvent.click(radio('12:00'));
    await act(async () => reject(refusal(409, 'TIME_NOT_AVAILABLE')));
    expect(query().get('starts_at')).toBe(at(TOMORROW, '12:00'));
    expect(radio('12:00')).toBeChecked();
    await userEvent.click(button('Continue'));
    expect(await screen.findByRole('button', { name: 'Book the visit' })).toBeEnabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('does not blame a new time for the refusal of the earlier one', async () => {
    const { answer, reject } = later<unknown>();
    const { api } = start({
      search: chosen('contacts'),
      prepare: ({ post }) => post.mockReturnValueOnce(answer),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Book the visit' }));
    await userEvent.click(button('Change the time'));
    await userEvent.click(radio('12:00'));
    await userEvent.click(button('Continue'));
    expect(await screen.findByRole('button', { name: 'Book the visit' })).toBeDisabled();
    await act(async () => reject(refusal(409, 'TIME_NOT_AVAILABLE')));
    await waitFor(() => expect(button('Book the visit')).toBeEnabled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    api.post.mockResolvedValue(bookedVisit(at(TOMORROW, '12:00')));
    await userEvent.click(button('Book the visit'));
    expect(await screen.findByRole('heading', { name: 'Your visit is booked' })).toBeVisible();
  });

  it('calls a booked visit free when nothing is paid', async () => {
    start({
      search: chosen('contacts'),
      given: { employees: [{ ...olha, price: null, price_type: 'FREE' }] },
      // The visit stores 0, not an empty price.
      prepare: ({ post }) => post.mockResolvedValue(bookedVisit(TEN, { price: 0 })),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Book the visit' }));
    await screen.findByRole('heading', { name: 'Your visit is booked' });
    expect(summary().getByText('Free')).toBeVisible();
  });

  it.each([
    ['TIME_NOT_AVAILABLE', 'no longer free'],
    ['OVERLAP_CONFLICT', 'already taken'],
  ])('returns to the free times when somebody was faster: %s', async (code, text) => {
    start({
      search: chosen('contacts'),
      prepare: ({ post }) =>
        post.mockImplementation(() => {
          free[olha.id] = [freeDay(TOMORROW, '12:00')];
          return Promise.reject(refusal(409, code));
        }),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Book the visit' }));
    expect(await findToast('error')).toHaveTextContent(text);
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(await screen.findByRole('radio', { name: '12:00' })).toBeVisible();
    await waitFor(() =>
      expect(screen.queryByRole('radio', { name: '10:00' })).not.toBeInTheDocument(),
    );
    expect(query().has('step')).toBe(false);
  });

  it('explains the limit of upcoming visits and stays', async () => {
    start({
      search: chosen('contacts'),
      prepare: ({ post }) => post.mockRejectedValue(refusal(409, 'BOOKING_LIMIT_REACHED')),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Book the visit' }));
    expect(await findToast('error')).toHaveTextContent('5 upcoming visits');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(button('Book the visit')).toBeEnabled();
  });

  it('sends the same booking again after a lost answer', async () => {
    const { api } = start({
      search: chosen('contacts'),
      prepare: ({ post }) =>
        post
          .mockImplementationOnce(() => {
            // It was booked, so the time is not free any more.
            free[olha.id] = [];
            return Promise.reject(refusal(null, 'ERR_NETWORK'));
          })
          .mockResolvedValueOnce(bookedVisit(TEN)),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Book the visit' }));
    expect(await findToast('error')).toHaveTextContent('Something went wrong');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    // Returning to the page does not load the free times in this step.
    act(() => void window.dispatchEvent(new Event('visibilitychange')));
    await userEvent.click(button('Book the visit'));
    expect(await screen.findByRole('heading', { name: 'Your visit is booked' })).toBeVisible();
    const [first, second] = api.post.mock.calls;
    expect(second).toEqual(first);
  });

  it('loads the page again when the employee is no longer available', async () => {
    router.refresh.mockClear();
    start({
      search: chosen('contacts'),
      prepare: ({ post }) => post.mockRejectedValue(refusal(422, 'EMPLOYEE_NOT_AVAILABLE')),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Book the visit' }));
    expect(await findToast('error')).toHaveTextContent('no longer available');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  it('offers the other ways when the session is over', async () => {
    start({
      search: chosen('contacts'),
      prepare: ({ post }) =>
        post.mockImplementation(() => {
          // As the API client does.
          clearTokens();
          return Promise.reject(refusal(401, 'UNAUTHORIZED'));
        }),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Book the visit' }));
    expect(await findToast('error')).toHaveTextContent('Your session has ended');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Log in' })).toBeVisible();
    expect(query().get('starts_at')).toBe(TEN);
    expect(summary().getByText('10:00–11:00')).toBeVisible();
  });
});

describe('as a visitor', () => {
  const PHONE = '+380671112233';
  const field = (name: string | RegExp) => screen.getByLabelText(name);
  async function fill() {
    await userEvent.type(await screen.findByLabelText('First name'), 'Iryna');
    await userEvent.type(field('Phone'), '0671112233');
  }
  async function toCode(options: Start = {}) {
    const result = start({
      search: chosen('contacts'),
      ...options,
      prepare: (api) => {
        api.post.mockResolvedValue(undefined);
        options.prepare?.(api);
      },
    });
    await fill();
    await userEvent.click(button('Get code'));
    await screen.findByLabelText('Code from the SMS');
    return result;
  }

  it.each(['en', 'ua'] as const)('can sign in and return to this step: %s', async (locale) => {
    start({ search: chosen('contacts'), locale });
    const names = locale === 'en' ? ['Log in', 'Register'] : ['Увійти', 'Зареєструватися'];
    for (const [index, path] of ['/login', '/registration'].entries()) {
      const link = await screen.findByRole('link', { name: names[index] });
      const url = new URL(link.getAttribute('href')!, 'http://localhost');
      expect(url.pathname).toBe(path);
      const back = new URL(url.searchParams.get('redirect')!, 'http://localhost');
      expect(back.pathname).toBe(`/${locale}/business/anna/book/${options.procedure.id}`);
      expect(back.search).toBe(chosen('contacts'));
    }
  });

  it('is offered only accounts when codes cannot be sent', async () => {
    start({ search: chosen('contacts'), given: { guest_booking: false } });
    expect(await screen.findByRole('link', { name: 'Register' })).toBeVisible();
    expect(screen.queryByLabelText('First name')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Get code' })).not.toBeInTheDocument();
  });

  it('gets errors at the fields, and no request is sent', async () => {
    const { api } = start({ search: chosen('contacts') });
    await userEvent.type(await screen.findByLabelText('Phone'), '67111');
    await userEvent.click(button('Get code'));
    expect(await screen.findByText('Enter the first name, up to 80 characters')).toBeVisible();
    expect(screen.getByText('Enter the full phone number')).toBeVisible();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('books with a name, a phone and the code, which are stored nowhere', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const addresses: string[] = [];
    for (const method of ['pushState', 'replaceState'] as const) {
      const change = window.history[method].bind(window.history);
      vi.spyOn(window.history, method).mockImplementation((...args) => {
        addresses.push(String(args[2]));
        change(...args);
      });
    }
    const { api } = await toCode();
    expect(api.post).toHaveBeenCalledWith('/bookings/guest/code', { phone: PHONE, locale: 'en' });
    expect(screen.getByText(`We sent a code to ${PHONE}`)).toBeVisible();
    expect(field('Code from the SMS')).toHaveFocus();

    api.post.mockResolvedValue(bookedVisit(TEN));
    await userEvent.type(field('Code from the SMS'), '012345');
    await userEvent.dblClick(button('Book the visit'));
    expect(await screen.findByRole('heading', { name: 'Your visit is booked' })).toHaveFocus();
    expect(api.post).toHaveBeenCalledTimes(2);
    expect(api.post).toHaveBeenLastCalledWith('/bookings/guest', {
      business_id: options.business.id,
      employee_id: olha.id,
      procedure_id: options.procedure.id,
      starts_at: TEN,
      first_name: 'Iryna',
      phone: PHONE,
      code: '012345',
    });
    const kept = JSON.stringify([
      addresses,
      window.location.href,
      window.history.state,
      setItem.mock.calls,
      { ...window.localStorage },
      { ...window.sessionStorage },
    ]);
    expect(kept).not.toMatch(/Iryna|671112233|012345/);
    expect(addresses.length).toBeGreaterThan(1);
    vi.restoreAllMocks();
  });

  it('asks for all 6 digits', async () => {
    const { api } = await toCode();
    await userEvent.type(field('Code from the SMS'), '123');
    await userEvent.click(button('Book the visit'));
    expect(await screen.findByText('Enter all 6 digits')).toBeVisible();
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it('changes the number with everything still filled in', async () => {
    const { api } = await toCode();
    await userEvent.click(button('Change number'));
    expect(field('First name')).toHaveValue('Iryna');
    expect(field('Phone')).toHaveDisplayValue(/67.*111.*22.*33/);
    // The same number has its code already.
    await userEvent.click(button('Get code'));
    expect(await screen.findByLabelText('Code from the SMS')).toBeVisible();
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it('can ask for a new code after 60 seconds', async () => {
    vi.useFakeTimers({ now: NOW, shouldAdvanceTime: true });
    const { api } = await toCode();
    expect(button(/^Send again in (1:00|0:59)$/)).toBeDisabled();
    act(() => void vi.advanceTimersByTime(20_000));
    expect(button(/^Send again in 0:(40|39)$/)).toBeDisabled();
    act(() => void vi.advanceTimersByTime(41_000));
    fireEvent.click(button('Send again'));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(button(/^Send again in/)).toBeDisabled());
  });

  it('cannot change the number while a new code is requested, and can afterwards', async () => {
    vi.useFakeTimers({ now: NOW, shouldAdvanceTime: true });
    const { api } = await toCode();
    act(() => void vi.advanceTimersByTime(61_000));
    const { answer, resolve } = later<unknown>();
    api.post.mockReturnValueOnce(answer);
    fireEvent.click(button('Send again'));
    await waitFor(() => expect(button('Change number')).toBeDisabled());
    await act(async () => resolve(undefined));
    fireEvent.click(button('Change number'));
    fireEvent.change(field('Phone'), { target: { value: '+380 67 111 22 44' } });
    fireEvent.click(button('Get code'));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(3));
  });

  it('cannot ask for a new code while the visit is booked', async () => {
    vi.useFakeTimers({ now: NOW, shouldAdvanceTime: true });
    const { api } = await toCode();
    act(() => void vi.advanceTimersByTime(61_000));
    expect(button('Send again')).toBeEnabled();
    const { answer, reject } = later<unknown>();
    api.post.mockReturnValueOnce(answer);
    fireEvent.change(field('Code from the SMS'), { target: { value: '012345' } });
    fireEvent.click(button('Book the visit'));
    await waitFor(() => expect(button('Send again')).toBeDisabled());
    await act(async () => reject(refusal(422, 'CODE_EXPIRED')));
    await waitFor(() => expect(button('Send again')).toBeEnabled());
    fireEvent.click(button('Send again'));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(3));
  });

  it('loses nothing that was typed when a new day begins', async () => {
    vi.useFakeTimers({ now: NOW, shouldAdvanceTime: true });
    const { api } = start({ search: chosen('contacts') });
    fireEvent.change(await screen.findByLabelText('First name'), { target: { value: 'Iryna' } });
    const loaded = api.get.mock.calls.length;
    vi.setSystemTime(at(TOMORROW, '00:01'));
    await act(async () => void vi.advanceTimersByTime(61_000));
    expect(api.get.mock.calls.length).toBe(loaded);
    expect(field('First name')).toHaveValue('Iryna');
  });

  it('waits as long as the server says, and accepts the earlier code', async () => {
    await toCode({
      prepare: ({ post }) =>
        post.mockRejectedValue(refusal(429, 'CODE_ALREADY_SENT', { retry_after_seconds: 3000 })),
    });
    expect(screen.getByText(/A code was sent to \+380671112233 a short time ago/)).toBeVisible();
    expect(button(/^Send again in (50:00|49:5\d)$/)).toBeDisabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(toasts('error')).toEqual([]);
  });

  it('says when the code could not be sent', async () => {
    start({
      search: chosen('contacts'),
      prepare: ({ post }) => post.mockRejectedValue(refusal(503, 'CODE_NOT_SENT')),
    });
    await fill();
    await userEvent.click(button('Get code'));
    expect(await findToast('error')).toHaveTextContent('could not be sent');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(button('Get code')).toBeEnabled();
  });

  it.each([
    ['CODE_WRONG', 'The code is wrong'],
    ['CODE_EXPIRED', 'Get a new one'],
  ])('shows at the field what is wrong with the code: %s', async (code, text) => {
    const { api } = await toCode();
    api.post.mockRejectedValue(refusal(422, code));
    await userEvent.type(field('Code from the SMS'), '111111');
    await userEvent.click(button('Book the visit'));
    await waitFor(() =>
      expect(field('Code from the SMS')).toHaveAccessibleDescription(expect.stringContaining(text)),
    );
    expect(button(/^Send again/)).toBeVisible();
    expect(toasts('error')).toEqual([]);
    // It was about the earlier value.
    await userEvent.type(field('Code from the SMS'), '{Backspace}');
    expect(screen.queryByText(new RegExp(text))).not.toBeInTheDocument();
  });

  it('chooses another time and books it with the same code', async () => {
    const { api } = await toCode();
    api.post.mockImplementationOnce(() => {
      free[olha.id] = [freeDay(TOMORROW, '12:00')];
      return Promise.reject(refusal(409, 'TIME_NOT_AVAILABLE'));
    });
    await userEvent.type(field('Code from the SMS'), '012345');
    await userEvent.click(button('Book the visit'));
    await userEvent.click(await screen.findByRole('radio', { name: '12:00' }));
    await userEvent.click(button('Continue'));
    expect(await screen.findByLabelText('Code from the SMS')).toHaveValue('012345');
    api.post.mockResolvedValue(bookedVisit(at(TOMORROW, '12:00')));
    await userEvent.click(button('Book the visit'));
    await screen.findByRole('heading', { name: 'Your visit is booked' });
    expect(api.post).toHaveBeenLastCalledWith(
      '/bookings/guest',
      expect.objectContaining({
        first_name: 'Iryna',
        phone: PHONE,
        code: '012345',
        starts_at: at(TOMORROW, '12:00'),
      }),
    );
  });
});
