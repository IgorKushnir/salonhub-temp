import { ApiError } from '@salonhub/shared/api';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storeTokens } from '@/lib/api';
import { answer, business } from '@/test/business';
import { authResult, renderApp, user } from '@/test/render';
import { findToast } from '@/test/toasts';
import { anna, olha, staffAnswers } from '@/test/staff';
import { EmployeeList } from './EmployeeList';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

const url = `/businesses/${business.id}`;
const open = async (values: Record<string, unknown> = {}) => {
  const app = renderApp(<EmployeeList business_id={business.id} />, ({ get }) =>
    answer(get, { ...staffAnswers(), ...values }),
  );
  await screen.findByRole('table', { name: 'Employees' });
  return app;
};
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
/** The rows of the table without the headers. */
const rows = () => screen.getAllByRole('row').slice(1);
const names = () =>
  rows().map((row) => row.textContent!.match(/Anna Koval|Ira Chorna|Olha Bila/)![0]);
const card = (name: string) => within(rows().find((row) => row.textContent!.includes(name))!);
const booking = (name: string) => screen.getByRole('switch', { name: `Online booking: ${name}` });

describe('EmployeeList', () => {
  it('shows what is known about each employee', async () => {
    await open();
    expect(names()).toEqual(['Anna Koval', 'Ira Chorna', 'Olha Bila']);
    const olhas = card('Olha Bila');
    expect(olhas.getByText('Stylist · Employee')).toBeVisible();
    expect(olhas.getByRole('link', { name: olha.phone! })).toBeVisible();
    expect(olhas.getByRole('link', { name: olha.email! })).toBeVisible();
    expect(olhas.getByText('Active')).toBeVisible();
    expect(olhas.getByRole('link', { name: 'Olha Bila' })).toHaveAttribute(
      'href',
      `${url}/employees/${olha.id}`,
    );
    expect(card('Ira Chorna').getByText('Inactive')).toBeVisible();
    expect(card('Anna Koval').getByText('Owner')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Add an employee' })).toHaveAttribute(
      'href',
      `${url}/employees/new`,
    );
  });

  it('offers each position once and filters by it', async () => {
    await open();
    await press('Position');
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'All positions',
      'stylist',
    ]);
    await userEvent.click(screen.getByRole('option', { name: 'stylist' }));
    expect(names()).toEqual(['Ira Chorna', 'Olha Bila']);
  });

  it('filters by status, and clears the filters when nobody is left', async () => {
    await open({ [`${url}/employees`]: [anna, olha] });
    await press('Status');
    await userEvent.click(screen.getByRole('option', { name: 'Active only' }));
    expect(names()).toHaveLength(2);
    await press('Status');
    await userEvent.click(screen.getByRole('option', { name: 'Inactive only' }));
    expect(screen.getByText('No such employees')).toBeVisible();
    await press('Clear the filters');
    expect(names()).toHaveLength(2);
  });

  it('switches online booking without opening the page', async () => {
    const { api } = await open();
    let finish: (saved: typeof olha) => void = () => {};
    api.patch.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await userEvent.click(booking('Olha Bila'));
    expect(api.patch).toHaveBeenCalledExactlyOnceWith(`${url}/employees/${olha.id}`, {
      bookable: false,
    });
    expect(booking('Olha Bila')).not.toBeChecked();
    expect(booking('Olha Bila')).toBeDisabled();
    const saved = { ...olha, bookable: false };
    answer(api.get, { ...staffAnswers(), [`${url}/employees`]: [anna, saved] });
    await act(async () => finish(saved));
    await waitFor(() => expect(booking('Olha Bila')).toBeEnabled());
    expect(booking('Olha Bila')).not.toBeChecked();
    expect(booking('Anna Koval')).toBeChecked();
  });

  it('returns the switch and explains when it fails', async () => {
    const { api } = await open();
    api.patch.mockRejectedValue(new ApiError('Network Error'));
    await userEvent.click(booking('Olha Bila'));
    expect(await findToast('error')).toHaveTextContent('Something went wrong');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(booking('Olha Bila')).toBeChecked();
    expect(booking('Olha Bila')).toBeEnabled();
  });

  it('is read-only for an employee, except for their own page', async () => {
    const me = { ...olha, user_id: user.id };
    const owner = { ...anna, user_id: business.id };
    await open({
      [url]: { ...business, my_role: 'EMPLOYEE' },
      [`${url}/employees`]: [owner, me],
    });
    expect(screen.queryByRole('link', { name: 'Add an employee' })).not.toBeInTheDocument();
    expect(card('Anna Koval').queryByRole('link')).not.toBeInTheDocument();
    expect(card('Olha Bila').getByRole('link', { name: 'Olha Bila' })).toBeVisible();
    for (const control of screen.getAllByRole('switch')) expect(control).toBeDisabled();
  });

  it('protects the owner from a manager, and the only master', async () => {
    const owner = { ...anna, user_id: business.id };
    await open({
      [url]: { ...business, my_role: 'MANAGER' },
      [`${url}/employees`]: [owner, olha],
    });
    expect(booking('Anna Koval')).toBeDisabled();
    expect(booking('Olha Bila')).toBeEnabled();
  });

  it('does not let a solo master stop online booking', async () => {
    await open({ [url]: { ...business, type: 'MASTER' } });
    expect(booking('Anna Koval')).toBeDisabled();
    expect(booking('Olha Bila')).toBeEnabled();
  });

  it('offers to load the list again', async () => {
    const { api } = renderApp(<EmployeeList business_id={business.id} />, ({ get }) =>
      answer(get, { ...staffAnswers(), [`${url}/employees`]: new ApiError('Network Error') }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the data');
    answer(api.get, staffAnswers());
    await press('Try again');
    expect(await screen.findByRole('link', { name: 'Olha Bila' })).toBeVisible();
  });
});
