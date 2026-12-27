import { ApiError } from '@salonhub/shared/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VisitList } from '@/components/VisitList';
import { storeTokens } from '@/lib/api';
import { answer, business, workingHour } from '@/test/business';
import { authResult, renderApp } from '@/test/render';
import { findToast, toasts } from '@/test/toasts';
import { anna, olha } from '@/test/staff';
import {
  client,
  finished,
  manicure,
  NOW,
  paramsOf,
  pedicure,
  started,
  visit,
  visitAnswers,
} from '@/test/visits';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));
vi.mock('next/navigation', () => import('@/test/search-params'));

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
const url = `/businesses/${business.id}`;
const employee = { ...business, my_role: 'EMPLOYEE' as const };
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));
const list = (name: string) => screen.getByRole('button', { name });
const pick = async (name: string, option: string | RegExp) => {
  await userEvent.click(list(name));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};
/** Labels of a closed list. */
const optionsOf = async (name: string) => {
  await userEvent.click(list(name));
  const labels = (await screen.findAllByRole('option')).map((option) => option.textContent);
  await userEvent.click(list(name));
  return labels;
};
const dateField = () => screen.getByRole('textbox', { name: 'Date' });
const setDate = async (text: string) => {
  await userEvent.clear(dateField());
  await userEvent.type(dateField(), text);
};

async function create(options?: Options) {
  const app = renderApp(<VisitList business_id={business.id} />, ({ get }) =>
    answer(get, visitAnswers(options)),
  );
  await userEvent.click(await screen.findByRole('button', { name: 'New visit' }));
  await screen.findByRole('dialog', { name: 'New visit' });
  return app;
}
async function edit(opened = visit, options: Options = {}) {
  const app = renderApp(<VisitList business_id={business.id} />, ({ get }) =>
    answer(get, visitAnswers({ visits: [opened], ...options })),
  );
  const table = await screen.findByRole('table');
  await userEvent.click(within(table).getByRole('button', { name: 'Olena Marchuk' }));
  await screen.findByText(/^Recorded by/);
  return app;
}
/** Everything but the client. */
const fill = async (time: string | RegExp = /^12:00/) => {
  await pick('Employee', /Olha/);
  await pick('Procedure', /Manicure/);
  await setDate('09012026');
  await pick('Time', time);
};
const chooseClient = async () => {
  await userEvent.type(screen.getByRole('combobox', { name: 'Client' }), 'mar');
  await userEvent.click(await screen.findByRole('option', { name: /Olena Marchuk/ }));
};

describe('a new visit', () => {
  it('is saved for a found client at the time of the business', async () => {
    const { api } = await create();
    api.post.mockResolvedValue({ ...visit, id: finished.id });
    await userEvent.type(screen.getByRole('combobox', { name: 'Client' }), 'mar');
    await waitFor(() =>
      expect(paramsOf(api.get, 'clients')).toEqual([{ page: 1 }, { page: 1, search: 'mar' }]),
    );
    await userEvent.click(await screen.findByRole('option', { name: /Olena Marchuk/ }));
    await fill();
    await userEvent.type(screen.getByRole('textbox', { name: /^Comment/ }), ' First time ');
    await press('Record the visit');
    expect(api.post).toHaveBeenCalledExactlyOnceWith(`${url}/appointments`, {
      client_id: client.id,
      employee_id: olha.id,
      procedure_id: manicure.id,
      // 12:00 in Kyiv.
      starts_at: '2026-01-09T10:00:00.000Z',
      comment: 'First time',
    });
    expect(await findToast('success')).toHaveTextContent('The visit is recorded');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(paramsOf(api.get, 'appointments')).toHaveLength(2);
    // Fills in the whole form, which takes long on a busy computer.
  }, 15_000);

  it('can be for a client who is not in the list', async () => {
    const { api } = await create({ clients: [] });
    api.post.mockResolvedValue(visit);
    await userEvent.type(screen.getByRole('combobox', { name: 'Client' }), 'Iryna Bondar');
    await userEvent.click(
      await screen.findByRole('option', { name: 'Add a new client “Iryna Bondar”' }),
    );
    expect(screen.getByRole('textbox', { name: 'First name' })).toHaveValue('Iryna');
    expect(screen.getByRole('textbox', { name: /^Last name/ })).toHaveValue('Bondar');
    await userEvent.type(screen.getByRole('textbox', { name: /^Phone/ }), '0501234567');
    await fill();
    await press('Record the visit');
    expect(api.post).toHaveBeenCalledExactlyOnceWith(
      `${url}/appointments`,
      expect.objectContaining({
        new_client: { first_name: 'Iryna', last_name: 'Bondar', phone: '+380501234567' },
      }),
    );
  });

  it('can go back to the whole list of clients', async () => {
    const { api } = await create();
    await userEvent.type(screen.getByRole('combobox', { name: 'Client' }), 'Iryna');
    await waitFor(() => expect(paramsOf(api.get, 'clients')).toHaveLength(2));
    await userEvent.click(await screen.findByRole('option', { name: /Add a new client/ }));
    await press('Choose from the list of clients');
    await userEvent.click(screen.getByRole('combobox', { name: 'Client' }));
    expect(screen.getByRole('option', { name: 'Add a new client' })).toBeVisible();
  });

  it('takes a typed phone as the phone of the new client', async () => {
    await create({ clients: [] });
    await userEvent.type(screen.getByRole('combobox', { name: 'Client' }), '050 123');
    await userEvent.click(await screen.findByRole('option', { name: /Add a new client/ }));
    expect(screen.getByRole('textbox', { name: /^Phone/ })).toHaveValue('+38 (050) 123');
    expect(screen.getByRole('textbox', { name: 'First name' })).toHaveValue('');
  });

  it('shows price and duration before saving', async () => {
    await create();
    await pick('Employee', /Olha/);
    await pick('Procedure', /Pedicure/);
    expect(screen.getByText('800.00 UAH')).toBeVisible();
    expect(screen.getByText('1 hour 30 min')).toBeVisible();
  });

  it('offers active employees and what the chosen one performs', async () => {
    await create();
    expect(await optionsOf('Employee')).toEqual(['Anna Koval', 'Olha Bila Stylist']);
    expect(list('Procedure')).toBeDisabled();
    await pick('Employee', 'Anna Koval');
    expect(await optionsOf('Procedure')).toEqual(['Manicure 1 hour · 500.00 UAH']);
  });

  it('clears the procedure and time when the next employee does not perform it', async () => {
    await create();
    await pick('Employee', /Olha/);
    await pick('Procedure', /Pedicure/);
    await pick('Time', /^12:00/);
    await pick('Employee', 'Anna Koval');
    expect(list('Procedure')).toHaveTextContent('Choose');
    expect(list('Time')).toHaveTextContent('Choose');
    expect(list('Time')).toBeDisabled();
  });

  it('keeps them when the next employee performs it too', async () => {
    await create();
    await pick('Employee', /Olha/);
    await pick('Procedure', /Manicure/);
    await pick('Time', /^12:00/);
    await pick('Employee', 'Anna Koval');
    expect(list('Procedure')).toHaveTextContent('Manicure');
    expect(list('Time')).toHaveTextContent('12:00');
  });

  it('shows every missing field and sends nothing', async () => {
    const { api } = await create();
    await press('Record the visit');
    expect((await screen.findAllByRole('alert')).map(({ textContent }) => textContent)).toEqual([
      'Choose a client or add a new one',
      'Choose an employee',
      'Choose a procedure',
      'Choose the time',
    ]);
    expect(api.post).not.toHaveBeenCalled();
  });

  it('keeps the values after a failure', async () => {
    const { api } = await create();
    api.post.mockRejectedValue(new ApiError('x', { status: 500 }));
    await chooseClient();
    await fill();
    await press('Record the visit');
    expect(await screen.findByText('Something went wrong. Try again')).toBeVisible();
    expect(screen.getByRole('combobox', { name: 'Client' })).toHaveValue('Olena Marchuk');
    expect(list('Time')).toHaveTextContent('12:00');
  });

  it('explains that the business has no active procedures', async () => {
    await create({ procedures: [{ ...manicure, status: 'INACTIVE' }] });
    const dialog = screen.getByRole('dialog');
    expect(await within(dialog).findByRole('note')).toHaveTextContent('no active procedures');
    expect(within(dialog).getByRole('link', { name: 'Go to procedures' })).toHaveAttribute(
      'href',
      `${url}/procedures`,
    );
  });

  it('explains that the employee has no procedures', async () => {
    await create({ procedures: [pedicure] });
    await pick('Employee', 'Anna Koval');
    expect(screen.getByText(/This employee has no active procedures/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Open the employee' })).toHaveAttribute(
      'href',
      `${url}/employees/${anna.id}`,
    );
  });

  it('is only for oneself as an employee, with a typed client', async () => {
    const { api } = await create({ current: employee });
    api.post.mockResolvedValue(visit);
    expect(screen.queryByRole('combobox', { name: 'Client' })).not.toBeInTheDocument();
    expect(list('Employee')).toBeDisabled();
    expect(list('Employee')).toHaveTextContent('Anna Koval');
    await userEvent.type(screen.getByRole('textbox', { name: 'First name' }), 'Ira');
    await pick('Procedure', /Manicure/);
    await pick('Time', /^12:00/);
    await press('Record the visit');
    expect(api.post).toHaveBeenCalledExactlyOnceWith(`${url}/appointments`, {
      new_client: { first_name: 'Ira' },
      employee_id: anna.id,
      procedure_id: manicure.id,
      starts_at: '2026-01-08T10:00:00.000Z',
    });
    expect(paramsOf(api.get, 'clients')).toEqual([]);
  });
});

describe('the time of a visit', () => {
  it('is offered around other visits, in steps of 15 minutes', async () => {
    await create();
    await pick('Employee', /Olha/);
    await pick('Procedure', /Manicure/);
    await setDate('09012026');
    const times = await optionsOf('Time');
    expect(times).toContain('09:00');
    expect(times).toContain('11:15');
    for (const time of ['09:15', '10:00', '10:45', '11:00']) expect(times).not.toContain(time);
  });

  it('is marked outside the business hours and in the past', async () => {
    const hours = [workingHour(4, '09:00', '19:00'), workingHour(5, null, null)];
    await create({ current: { ...business, working_hours: hours }, visits: [] });
    await pick('Employee', /Olha/);
    await pick('Procedure', /Manicure/);
    // Today, Thursday, at half past midnight.
    const today = await optionsOf('Time');
    expect(today).toContain('00:15 Outside business hours · In the past');
    expect(today).toContain('08:45 Outside business hours');
    expect(today).toContain('09:00');
    expect(today).toContain('18:15 Outside business hours');
    await setDate('09012026');
    const closed = await optionsOf('Time');
    expect(closed).toHaveLength(96);
    expect(closed.every((time) => time?.includes('Outside business hours'))).toBe(true);
  });

  it('cannot be chosen before the other fields', async () => {
    await create();
    expect(list('Time')).toBeDisabled();
    expect(screen.getByText(/Choose the employee, the procedure and the date first/)).toBeVisible();
    await pick('Employee', /Olha/);
    await pick('Procedure', /Manicure/);
    expect(list('Time')).toBeEnabled();
    await userEvent.clear(dateField());
    expect(list('Time')).toBeDisabled();
  });

  it('is loaded again when somebody else takes it, and the rest stays', async () => {
    const { api } = await create({ visits: [] });
    await chooseClient();
    await fill();
    api.post.mockImplementation(() => {
      answer(api.get, {
        ...visitAnswers({ visits: [] }),
        [`${url}/employees/${olha.id}/busy-times`]: [
          {
            appointment_id: started.id,
            starts_at: '2026-01-09T10:00:00.000Z',
            buffer_end_at: '2026-01-09T11:00:00.000Z',
          },
        ],
      });
      return Promise.reject(new ApiError('x', { status: 409, code: 'OVERLAP_CONFLICT' }));
    });
    await press('Record the visit');
    expect(await screen.findByText('This time is already taken. Choose another one')).toBeVisible();
    await screen.findByText('The chosen time is not free. Choose another one');
    expect(list('Time')).toHaveTextContent('Choose');
    expect(screen.getByRole('combobox', { name: 'Client' })).toHaveValue('Olena Marchuk');
    expect(list('Procedure')).toHaveTextContent('Manicure');
    expect(await optionsOf('Time')).not.toContain('12:00');
    // It is not sent again.
    await press('Record the visit');
    expect(api.post).toHaveBeenCalledOnce();
  });

  it('can be loaded again after a failure', async () => {
    const { api } = await create();
    answer(api.get, {
      ...visitAnswers(),
      [`${url}/employees/${olha.id}/busy-times`]: new ApiError('Network Error'),
    });
    await pick('Employee', /Olha/);
    await pick('Procedure', /Manicure/);
    expect(await screen.findByText('Could not load the free times')).toBeVisible();
    answer(api.get, visitAnswers());
    await press('Try again');
    await pick('Time', /^12:00/);
  });
});

describe('an opened visit', () => {
  it('says that a guest booked it, who has no account', async () => {
    renderApp(<VisitList business_id={business.id} />, ({ get }) =>
      answer(get, visitAnswers({ visits: [{ ...visit, creator: null, created_by: null }] })),
    );
    const table = await screen.findByRole('table');
    await userEvent.click(within(table).getByRole('button', { name: 'Olena Marchuk' }));
    expect(await screen.findByText(/^Booked online without an account, /)).toBeVisible();
    expect(screen.queryByText(/^Recorded by/)).not.toBeInTheDocument();
  });

  it('shows its status, data and who recorded it', async () => {
    await edit();
    const dialog = screen.getByRole('dialog', { name: 'Visit' });
    expect(dialog).toHaveTextContent('Scheduled');
    expect(dialog).toHaveTextContent('Recorded by Anna Koval, Jan 5, 2026, 10:00');
    expect(screen.getByRole('combobox', { name: 'Client' })).toHaveValue('Olena Marchuk');
    expect(within(dialog).getByRole('link', { name: '+380671112233' })).toBeVisible();
    expect(dateField()).toHaveValue('09/01/2026');
    expect(within(dialog).getByText('450.00 UAH')).toBeVisible();
    // Its own time is free for it.
    await waitFor(() => expect(list('Time')).toHaveTextContent('10:00'));
    expect(await optionsOf('Time')).toContain('10:15');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('sends only what was changed', async () => {
    const { api } = await edit();
    api.patch.mockResolvedValue(visit);
    await pick('Time', /^15:00/);
    await press('Save');
    expect(api.patch).toHaveBeenCalledExactlyOnceWith(`${url}/appointments/${visit.id}`, {
      starts_at: '2026-01-09T13:00:00.000Z',
    });
    expect(await findToast('success')).toHaveTextContent('The visit is saved');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('can lose its comment', async () => {
    const { api } = await edit();
    api.patch.mockResolvedValue(visit);
    await userEvent.clear(screen.getByRole('textbox', { name: /^Comment/ }));
    await press('Save');
    expect(api.patch).toHaveBeenCalledWith(expect.any(String), { comment: null });
  });

  it('keeps its time of day on another date', async () => {
    const { api } = await edit();
    api.patch.mockResolvedValue(visit);
    await setDate('12012026');
    await waitFor(() => expect(list('Time')).toHaveTextContent('10:00'));
    await press('Save');
    expect(api.patch).toHaveBeenCalledWith(expect.any(String), {
      starts_at: '2026-01-12T08:00:00.000Z',
    });
  });

  it('shows the new price and duration of another procedure', async () => {
    await edit();
    await pick('Procedure', /Pedicure/);
    expect(screen.getByText('New price').parentElement).toHaveTextContent('800.00 UAH');
    expect(screen.getByText('New duration').parentElement).toHaveTextContent('1 hour 30 min');
  });

  it('keeps showing a deleted procedure, with the times for its duration', async () => {
    await edit(visit, { procedures: [pedicure] });
    expect(list('Procedure')).toHaveTextContent('Manicure');
    await pick('Time', /^15:00/);
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('asks before losing changes', async () => {
    const { api } = await edit();
    await userEvent.type(screen.getByRole('textbox', { name: /^Comment/ }), '!');
    await press('Close');
    const question = screen.getByRole('dialog', { name: 'Close without saving?' });
    await userEvent.click(within(question).getByRole('button', { name: 'Continue editing' }));
    expect(screen.getByRole('textbox', { name: /^Comment/ })).toHaveValue('Likes tea!');
    await userEvent.keyboard('{Escape}');
    await userEvent.click(
      within(screen.getByRole('dialog', { name: 'Close without saving?' })).getAllByRole('button', {
        name: 'Close',
      })[1]!,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('closes at once without changes', async () => {
    await edit();
    await press('Close');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('can only be read when it is finished', async () => {
    await edit(finished);
    const dialog = screen.getByRole('dialog', { name: 'Visit' });
    expect(dialog).toHaveTextContent('Completed');
    expect(dialog).toHaveTextContent('Likes tea');
    expect(dialog).toHaveTextContent('Jan 7, 2026, 10:00 – 11:00');
    expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument();
    expect(within(dialog).getAllByRole('button')).toHaveLength(1);
  });

  it('can be finished here, but not with unsaved changes', async () => {
    const { api } = await edit(started);
    api.patch.mockResolvedValue({ ...started, status: 'NO_SHOW' });
    const dialog = screen.getByRole('dialog', { name: 'Visit' });
    const noShow = within(dialog).getByRole('button', { name: 'No-show' });
    const comment = screen.getByRole('textbox', { name: /^Comment/ });
    await userEvent.type(comment, '!');
    expect(noShow).toBeDisabled();
    await userEvent.type(comment, '{Backspace}');
    await userEvent.click(noShow);
    expect(api.patch).toHaveBeenCalledWith(`${url}/appointments/${started.id}/status`, {
      status: 'NO_SHOW',
    });
    expect(await findToast('success')).toHaveTextContent('marked as a no-show');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('becomes read-only when somebody else has finished it', async () => {
    const { api } = await edit(started);
    api.patch.mockImplementation(() => {
      answer(api.get, visitAnswers({ visits: [{ ...started, status: 'CANCELLED' }] }));
      return Promise.reject(new ApiError('x', { status: 409, code: 'ILLEGAL_STATUS_TRANSITION' }));
    });
    await press('Complete');
    const dialog = screen.getByRole('dialog', { name: 'Visit' });
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('already changed');
    expect(await within(dialog).findByText('Cancelled')).toBeVisible();
    expect(within(dialog).queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  });

  it('explains why unsaved changes are gone when somebody else has finished it', async () => {
    const { api } = await edit(started);
    api.patch.mockImplementation(() => {
      answer(api.get, visitAnswers({ visits: [{ ...started, status: 'CANCELLED' }] }));
      return Promise.reject(new ApiError('x', { status: 409, code: 'APPOINTMENT_FINISHED' }));
    });
    await userEvent.type(screen.getByRole('textbox', { name: /^Comment/ }), '!');
    await press('Save');
    const dialog = screen.getByRole('dialog', { name: 'Visit' });
    expect(await within(dialog).findByText('Cancelled')).toBeVisible();
    expect(within(dialog).queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    expect(within(dialog).getByRole('alert')).toHaveTextContent('already changed');
  });

  it('closes at once after somebody else has finished it', async () => {
    const { api } = await edit(started);
    api.patch.mockImplementation(() => {
      answer(api.get, visitAnswers({ visits: [{ ...started, status: 'CANCELLED' }] }));
      return Promise.reject(new ApiError('x', { status: 409, code: 'APPOINTMENT_FINISHED' }));
    });
    await userEvent.type(screen.getByRole('textbox', { name: /^Comment/ }), '!');
    await press('Save');
    await within(screen.getByRole('dialog', { name: 'Visit' })).findByText('Cancelled');
    await press('Close');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('is saved without the error of an earlier attempt to finish it', async () => {
    const { api } = await edit(started);
    api.patch.mockRejectedValueOnce(new ApiError('Network Error'));
    await press('Complete');
    expect(await findToast('error')).toHaveTextContent('Something went wrong');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    api.patch.mockResolvedValue(started);
    await userEvent.type(screen.getByRole('textbox', { name: /^Comment/ }), '!');
    await press('Save');
    expect(await screen.findByText('The visit is saved')).toBeVisible();
    // Only the earlier toast, which has not run out yet.
    expect(toasts('error')).toHaveLength(1);
  });

  it('shows an employee the client without a search', async () => {
    const { api } = await edit(
      { ...visit, employee_id: anna.id, employee: { ...visit.employee, id: anna.id } },
      { current: employee },
    );
    api.patch.mockResolvedValue(visit);
    expect(screen.getByRole('link', { name: '+380671112233' })).toBeVisible();
    expect(paramsOf(api.get, 'clients')).toEqual([]);
    await press('Choose another client');
    await userEvent.type(screen.getByRole('textbox', { name: 'First name' }), 'Ira');
    await press('Save');
    expect(api.patch).toHaveBeenCalledWith(expect.any(String), {
      new_client: { first_name: 'Ira' },
    });
  });

  it('says that the visit no longer exists', async () => {
    renderApp(<VisitList business_id={business.id} />, ({ get }) =>
      answer(get, {
        ...visitAnswers(),
        [`${url}/appointments/${visit.id}`]: new ApiError('x', { status: 404 }),
      }),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Olena Marchuk' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This visit was not found');
  });
});
