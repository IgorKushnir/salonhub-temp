import { ApiError } from '@salonhub/shared/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { storeTokens } from '@/lib/api';
import { answer, business } from '@/test/business';
import { router } from '@/test/navigation';
import { authResult, renderApp } from '@/test/render';
import { findToast } from '@/test/toasts';
import { client, finished, NOW, pageOf, paramsOf, visit, visitAnswers } from '@/test/visits';
import { ClientPage } from './ClientPage';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

process.env.TZ = 'America/New_York';

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  storeTokens(authResult.tokens);
});
afterEach(() => {
  vi.useRealTimers();
});

const url = `/businesses/${business.id}`;
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));

/** The API splits the visits by itself. */
async function open(scopes = { upcoming: [visit], past: [finished] }, details = client) {
  const current = { scopes, details };
  const app = renderApp(
    <ClientPage business_id={business.id} client_id={client.id} />,
    ({ get }) => {
      answer(get, visitAnswers());
      const rest = get.getMockImplementation()!;
      get.mockImplementation(
        (path: string, config?: { params: { scope: 'upcoming' | 'past' } }) => {
          if (path === `${url}/appointments`) {
            return Promise.resolve(pageOf(...current.scopes[config!.params.scope]));
          }
          if (path === `${url}/clients/${client.id}`) return Promise.resolve(current.details);
          return rest(path) as unknown;
        },
      );
    },
  );
  await screen.findByRole('heading', { name: 'Olena Marchuk' });
  return { ...app, current };
}

describe('the page of a client', () => {
  it('shows contacts and numbers of visits', async () => {
    await open();
    expect(screen.getByRole('link', { name: '+380671112233' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'olena@example.com' })).toBeVisible();
    for (const [name, count] of [
      ['Upcoming', '1'],
      ['Completed', '2'],
      ['Cancelled', '3'],
      ['No-show', '4'],
      ['Total', '11'],
    ]) {
      expect(screen.getByText(name!, { selector: 'dt' }).parentElement).toHaveTextContent(count!);
    }
    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute(
      'href',
      `${url}/clients/${client.id}/edit`,
    );
  });

  it('splits visits into upcoming, the nearest first, and past', async () => {
    const { api } = await open();
    const upcoming = await screen.findByRole('table', { name: 'Upcoming visits' });
    const past = await screen.findByRole('table', { name: 'Past visits' });
    expect(upcoming).toHaveTextContent('Jan 9, 2026, 10:00 – 11:00');
    expect(past).toHaveTextContent('Completed');
    expect(paramsOf(api.get, 'appointments')).toEqual([
      { client_id: client.id, scope: 'upcoming', sort: 'date-asc', page: 1 },
      { client_id: client.id, scope: 'past', sort: 'date-desc', page: 1 },
    ]);
  });

  it('says when there are no visits', async () => {
    await open({ upcoming: [], past: [] });
    expect(await screen.findByText('No upcoming visits')).toBeVisible();
    expect(await screen.findByText('No past visits')).toBeVisible();
  });

  it('updates numbers and both lists after a visit is cancelled here', async () => {
    const { api, current } = await open();
    const cancelled = { ...visit, status: 'CANCELLED' as const };
    api.patch.mockImplementation(() => {
      current.scopes = { upcoming: [], past: [cancelled] };
      current.details = {
        ...client,
        visits: { ...client.visits, upcoming: 0, cancelled: 33 },
      };
      return Promise.resolve(cancelled);
    });
    const table = await screen.findByRole('table', { name: 'Upcoming visits' });
    await userEvent.click(within(table).getByRole('button', { name: /^Actions/ }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Cancel the visit' }));
    await press('Cancel the visit');
    expect(await screen.findByText('No upcoming visits')).toBeVisible();
    expect(await screen.findByText('33')).toBeVisible();
    expect(screen.getByRole('table', { name: 'Past visits' })).toHaveTextContent('Cancelled');
    expect(await findToast('success')).toHaveTextContent('The visit is cancelled');
  });

  it('starts a new visit with this client', async () => {
    await open();
    await press('New visit');
    expect(await screen.findByRole('combobox', { name: 'Client' })).toHaveValue('Olena Marchuk');
  });

  it('saves the note on its tab', async () => {
    const { api } = await open();
    api.patch.mockResolvedValue({ ...client, notes: 'New' });
    await userEvent.click(screen.getByRole('tab', { name: 'Note' }));
    const note = screen.getByRole('textbox', { name: 'Private note' });
    expect(note).toHaveValue('Allergic to acetone');
    await userEvent.clear(note);
    await userEvent.type(note, 'New');
    await press('Save');
    expect(api.patch).toHaveBeenCalledExactlyOnceWith(`${url}/clients/${client.id}`, {
      notes: 'New',
    });
    expect(await findToast('success')).toHaveTextContent('Changes saved');
  });

  it('keeps the note after a failure', async () => {
    const { api } = await open();
    api.patch.mockRejectedValue(new ApiError('Network Error'));
    await userEvent.click(screen.getByRole('tab', { name: 'Note' }));
    const note = screen.getByRole('textbox', { name: 'Private note' });
    await userEvent.type(note, '!');
    await press('Save');
    expect(await findToast('error')).toHaveTextContent('Something went wrong');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(note).toHaveValue('Allergic to acetone!');
  });

  it('says that the client was not found and leads to the list', async () => {
    renderApp(<ClientPage business_id={business.id} client_id="x" />, ({ get }) =>
      answer(get, {
        ...visitAnswers(),
        [`${url}/clients/x`]: new ApiError('x', { status: 404, code: 'NOT_FOUND' }),
      }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('This client was not found');
    expect(screen.getByRole('link', { name: 'Clients' })).toHaveAttribute('href', `${url}/clients`);
  });
});

describe('deleting a client', () => {
  it('names the client and sends nothing when it is cancelled', async () => {
    const { api } = await open();
    await press('Delete the client');
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Olena Marchuk');
    expect(dialog).toHaveTextContent('removed for good');
    expect(dialog).toHaveTextContent('Past visits stay');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(api.delete).not.toHaveBeenCalled();
  });

  it('opens the list without asking for the deleted client again', async () => {
    const { api } = await open();
    api.delete.mockResolvedValue('');
    await press('Delete the client');
    api.get.mockClear();
    await press('Delete');
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledExactlyOnceWith({
        pathname: '/businesses/[business_id]/clients',
        params: { business_id: business.id },
      }),
    );
    expect(api.delete).toHaveBeenCalledWith(`${url}/clients/${client.id}`);
    expect(api.get).not.toHaveBeenCalledWith(`${url}/clients/${client.id}`);
  });

  it('shows which visits are in the way', async () => {
    const { api } = await open();
    api.delete.mockRejectedValue(
      new ApiError('x', {
        status: 409,
        code: 'APPOINTMENTS_IN_THE_WAY',
        data: {
          appointments: [{ starts_at: '2026-01-12T08:00:00.000Z' }, { starts_at: visit.starts_at }],
        },
      }),
    );
    await press('Delete the client');
    await press('Delete');
    const alert = await findToast('error');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(alert).toHaveTextContent('Visits: 2');
    expect(alert).toHaveTextContent('January 9, 2026');
    expect(router.replace).not.toHaveBeenCalled();
  });
});
