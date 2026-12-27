import { ApiError } from '@salonhub/shared/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTokens, storeTokens } from '@/lib/api';
import { router } from '@/test/navigation';
import { answer, answers, business, other, workingHour } from '@/test/business';
import { authResult, renderApp } from '@/test/render';
import { findToast } from '@/test/toasts';
import { staffAnswers } from '@/test/staff';
import { BusinessHome } from './BusinessHome';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const open = async (current = business, ...others: (typeof business)[]) => {
  const app = renderApp(<BusinessHome business_id={current.id} />, ({ get }) =>
    answer(get, answers(current, ...others)),
  );
  await screen.findByRole('heading', { name: current.name });
  return app;
};
const card = (name: RegExp) => screen.getByRole('link', { name });

describe('BusinessHome', () => {
  it('shows a new business: a draft, nothing filled in', async () => {
    await open();
    const approval = screen.getByRole('region', { name: 'Approval' });
    expect(approval).toHaveTextContent('Draft');
    expect(within(approval).getAllByRole('link')).toHaveLength(3);
    for (const [name, path] of [
      [/^Business info/, 'info'],
      [/^Location/, 'location'],
      [/^Working hours/, 'working-hours'],
    ] as const) {
      expect(card(name)).toHaveTextContent('Not filled in');
      expect(card(name)).toHaveAttribute('href', `/businesses/${business.id}/${path}`);
    }
    expect(screen.getByRole('link', { name: 'My businesses' })).toHaveAttribute(
      'href',
      '/businesses',
    );
  });

  it('marks filled sections and shows the address', async () => {
    await open({
      ...business,
      description: 'Text',
      working_hours: [workingHour(1)],
      location: {
        id: business.id,
        business_id: business.id,
        address: 'Main 1',
        city_id: business.id,
        geo: { lng: 30, lat: 50 },
        place_id: null,
        district_id: null,
        directions_note: null,
      },
    });
    for (const name of [/^Business info/, /^Location/, /^Working hours/]) {
      expect(card(name)).toHaveTextContent('Filled in');
      expect(card(name)).not.toHaveTextContent('Not filled in');
    }
    expect(card(/^Location/)).toHaveTextContent('Main 1');
  });

  it.each([
    ['REJECTED', 'Rejected'],
    ['HIDDEN', 'Hidden'],
  ] as const)('explains the status %s', async (status, text) => {
    await open({ ...business, status });
    expect(screen.getByRole('region', { name: 'Approval' })).toHaveTextContent(text);
  });

  it('counts all procedures and the active employees', async () => {
    renderApp(<BusinessHome business_id={business.id} />, ({ get }) => answer(get, staffAnswers()));
    await waitFor(() => expect(card(/^Procedures/)).toHaveTextContent('Total: 2'));
    expect(card(/^Procedures/)).toHaveAttribute('href', `/businesses/${business.id}/procedures`);
    await waitFor(() => expect(card(/^Employees/)).toHaveTextContent('Active: 2'));
    expect(card(/^Employees/)).toHaveAttribute('href', `/businesses/${business.id}/employees`);
  });

  it('shows an employee only the calendar, visits, procedures and employees', async () => {
    await open({ ...business, my_role: 'EMPLOYEE' });
    expect(card(/^Calendar/)).toHaveAttribute('href', `/businesses/${business.id}/calendar`);
    expect(card(/^Visits/)).toHaveAttribute('href', `/businesses/${business.id}/appointments`);
    expect(card(/^Procedures/)).toBeVisible();
    expect(card(/^Employees/)).toBeVisible();
    for (const name of [
      /^Clients/,
      /^Business info/,
      /^Location/,
      /^Working hours/,
      /^Booking settings/,
      /^Discounts/,
    ]) {
      expect(screen.queryByRole('link', { name })).not.toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: 'Delete business' })).not.toBeInTheDocument();
  });

  it('shows a manager every card, but no deletion', async () => {
    await open({ ...business, my_role: 'MANAGER' });
    for (const name of [
      /^Calendar/,
      /^Visits/,
      /^Procedures/,
      /^Employees/,
      /^Business info/,
      /^Location/,
      /^Working hours/,
    ]) {
      expect(card(name)).toBeVisible();
    }
    expect(card(/^Clients/)).toHaveAttribute('href', `/businesses/${business.id}/clients`);
    expect(card(/^Booking settings/)).toHaveAttribute(
      'href',
      `/businesses/${business.id}/booking-settings`,
    );
    expect(card(/^Discounts/)).toHaveAttribute('href', `/businesses/${business.id}/discounts`);
    await waitFor(() => expect(card(/^Discounts/)).toHaveTextContent('Not set up yet'));
    expect(screen.queryByRole('button', { name: 'Delete business' })).not.toBeInTheDocument();
  });

  it('counts the ready discounts on the card', async () => {
    const discount = {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'New clients',
      type: 'PERCENT',
      size: 20,
      currency: null,
      position: 0,
    };
    renderApp(<BusinessHome business_id={business.id} />, (api) => {
      answer(api.get, {
        ...answers(),
        [`/businesses/${business.id}/discounts`]: [discount],
      });
    });
    await screen.findByRole('heading', { name: business.name });
    await waitFor(() => expect(card(/^Discounts/)).toHaveTextContent('1 discount'));
  });

  it.each([
    [60, 60, 'Not later than 1 hour before a visit. Up to 2 months'],
    [2880, 45, 'Not later than 2 days before a visit. Up to 45 days'],
    [0, 365, 'At any time before a visit. Up to a year'],
  ])('shows the limits of booking: %i minutes, %i days', async (lead, horizon, text) => {
    await open({
      ...business,
      booking_min_lead_minutes: lead,
      booking_max_horizon_days: horizon,
    });
    expect(card(/^Booking settings/)).toHaveTextContent(text);
  });

  it('shows the reminders card to a manager, switched off by default', async () => {
    await open({ ...business, my_role: 'MANAGER' });
    expect(card(/^Reminders/)).toHaveAttribute(
      'href',
      `/businesses/${business.id}/appointment-reminders`,
    );
    await waitFor(() => expect(card(/^Reminders/)).toHaveTextContent('Off'));
  });

  it('shows how many reviews wait for a reply', async () => {
    renderApp(<BusinessHome business_id={business.id} />, ({ get }) =>
      answer(get, {
        ...answers(business),
        [`/businesses/${business.id}/reviews`]: { items: [], unanswered: 2 },
      }),
    );
    await screen.findByRole('heading', { name: business.name });
    expect(card(/^Reviews/)).toHaveAttribute('href', `/businesses/${business.id}/reviews`);
    await waitFor(() => expect(card(/^Reviews/)).toHaveTextContent('2 reviews wait for a reply'));
  });

  it('links the owner to the statistics', async () => {
    await open(business);
    expect(card(/^Statistics/)).toHaveAttribute('href', `/businesses/${business.id}/statistics`);
  });

  it('does not show the statistics card to an employee', async () => {
    await open({ ...business, my_role: 'EMPLOYEE' });
    expect(screen.queryByRole('link', { name: /^Statistics/ })).not.toBeInTheDocument();
  });

  it('does not show the reviews card to an employee', async () => {
    await open({ ...business, my_role: 'EMPLOYEE' });
    expect(screen.queryByRole('link', { name: /^Reviews/ })).not.toBeInTheDocument();
  });

  it('does not show the reminders card to an employee', async () => {
    await open({ ...business, my_role: 'EMPLOYEE' });
    await waitFor(() => expect(card(/^Procedures/)).toBeVisible());
    expect(screen.queryByRole('link', { name: /^Reminders/ })).toBeNull();
  });

  it('does not ask an employee for the discounts, which they cannot see', async () => {
    const app = await open({ ...business, my_role: 'EMPLOYEE' });
    await waitFor(() => expect(card(/^Procedures/)).toBeVisible());
    expect(app.api.get).not.toHaveBeenCalledWith(`/businesses/${business.id}/discounts`);
  });

  it('switches to another business', async () => {
    await open(business, other);
    await userEvent.click(await screen.findByRole('button', { name: 'Switch business' }));
    await userEvent.click(screen.getByRole('option', { name: 'Second salon' }));
    expect(router.push).toHaveBeenCalledExactlyOnceWith({
      pathname: '/businesses/[business_id]',
      params: { business_id: other.id },
    });
  });

  it('offers businesses beyond the first page of the list', async () => {
    renderApp(<BusinessHome business_id={business.id} />, ({ get }) => {
      answer(get, answers());
      const rest = get.getMockImplementation()!;
      get.mockImplementation((url: string, config?: { params: { page: number } }) =>
        url === '/businesses/mine'
          ? Promise.resolve({
              items: [config!.params.page === 1 ? business : other],
              total: 2,
              page: config!.params.page,
              page_size: 1,
            })
          : (rest(url) as unknown),
      );
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Switch business' }));
    expect(screen.getByRole('option', { name: 'Second salon' })).toBeVisible();
  });

  it('has no switcher for a single business', async () => {
    const { api } = await open();
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith('/businesses/mine', expect.anything()),
    );
    expect(screen.queryByRole('button', { name: 'Switch business' })).not.toBeInTheDocument();
  });

  it('sends a visitor to login and back', async () => {
    clearTokens();
    const { api } = renderApp(<BusinessHome business_id={business.id} />);
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith({
        pathname: '/login',
        query: { redirect: window.location.pathname },
      }),
    );
    expect(api.get).not.toHaveBeenCalled();
  });

  it.each([404, 400])('says that the business was not found after %i', async (status) => {
    renderApp(<BusinessHome business_id="x" />, ({ get }) =>
      answer(get, { '/businesses/x': new ApiError('x', { status, code: 'NOT_FOUND' }) }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('This business was not found');
    expect(screen.getByRole('link', { name: 'My businesses' })).toHaveAttribute(
      'href',
      '/businesses',
    );
  });

  it('offers to load the business again', async () => {
    const { api } = renderApp(<BusinessHome business_id={business.id} />, ({ get }) =>
      answer(get, { '/businesses': new ApiError('Network Error') }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the data');
    answer(api.get, answers());
    await press('Try again');
    expect(await screen.findByRole('heading', { name: business.name })).toBeVisible();
  });
});

describe('deleting a business', () => {
  it('sends nothing when it is cancelled', async () => {
    const { api } = await open();
    await press('Delete business');
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Nails by Anna');
    expect(dialog).toHaveTextContent('Upcoming visits will be cancelled');
    expect(dialog).toHaveTextContent('clients will not be told');
    expect(dialog).toHaveTextContent('This cannot be undone');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(api.delete).not.toHaveBeenCalled();
  });

  it('opens the list, without asking for the deleted business again', async () => {
    const { api } = await open(business, other);
    api.delete.mockResolvedValue('');
    api.get.mockClear();
    await press('Delete business');
    await press('Delete');
    await waitFor(() => expect(router.replace).toHaveBeenCalledExactlyOnceWith('/businesses'));
    expect(api.delete).toHaveBeenCalledWith(`/businesses/${business.id}`);
    expect(api.get).not.toHaveBeenCalledWith(`/businesses/${business.id}`);
    expect(screen.queryByText('This business was not found')).not.toBeInTheDocument();
  });

  it('shows a failure and stays', async () => {
    const { api } = await open();
    api.delete.mockRejectedValue(new ApiError('x', { status: 403, code: 'FORBIDDEN' }));
    await press('Delete business');
    await press('Delete');
    expect(await findToast('error')).toHaveTextContent('You do not have permission');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: business.name })).toBeVisible();
    expect(router.replace).not.toHaveBeenCalled();
  });
});
