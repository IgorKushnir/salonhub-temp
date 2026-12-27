import { type StaffEmployee, todayISO } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storeTokens } from '@/lib/api';
import { answer, business, workingHour } from '@/test/business';
import { router } from '@/test/navigation';
import { authResult, renderApp, user } from '@/test/render';
import { findToast } from '@/test/toasts';
import { anna, french, haircut, olha, staffAnswers, week } from '@/test/staff';
import { EditEmployee, NewEmployee } from './EmployeePage';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

const url = `/businesses/${business.id}`;
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const openTab = (name: RegExp) => userEvent.click(screen.getByRole('tab', { name }));
const day = (name: string) => screen.getByRole('checkbox', { name });
const type = async (label: string, text: string) => {
  await userEvent.clear(screen.getByLabelText(label));
  if (text) await userEvent.type(screen.getByLabelText(label), text);
};
const openNew = async (values: Record<string, unknown> = {}) => {
  const app = renderApp(<NewEmployee business_id={business.id} />, ({ get }) =>
    answer(get, { ...staffAnswers(), ...values }),
  );
  await screen.findByRole('tablist');
  return app;
};
const openEdit = async (
  employee: StaffEmployee = olha,
  { current = business, ...options }: Parameters<typeof staffAnswers>[0] = {},
) => {
  const app = renderApp(
    <EditEmployee business_id={business.id} employee_id={employee.id} />,
    ({ get }) => answer(get, staffAnswers({ current, employees: [anna, employee], ...options })),
  );
  await screen.findByRole('tablist');
  return app;
};
const suggested = [1, 2, 3, 4, 5].map((weekday) => ({ weekday, start: '09:00', end: '19:00' }));
const tomorrow = '2026-03-02T08:00:00.000Z';
const inTheWay = new ApiError('x', {
  status: 409,
  code: 'APPOINTMENTS_IN_THE_WAY',
  data: { appointments: [{ starts_at: '2026-03-09T08:00:00.000Z' }, { starts_at: tomorrow }] },
});

describe('NewEmployee', () => {
  it('needs only the names, and opens the page of the new employee', async () => {
    const { api } = await openNew();
    api.post.mockResolvedValue(olha);
    await userEvent.type(screen.getByLabelText('First name'), 'Olha');
    await userEvent.type(screen.getByLabelText('Last name'), 'Bila');
    await press('Create');
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith({
        pathname: '/businesses/[business_id]/employees/[employee_id]',
        params: { business_id: business.id, employee_id: olha.id },
      }),
    );
    expect(api.post).toHaveBeenCalledExactlyOnceWith(`${url}/employees`, {
      first_name: 'Olha',
      last_name: 'Bila',
      role: 'EMPLOYEE',
      bookable: true,
      start_date: todayISO(),
      procedure_ids: [],
      weekly_hours: suggested,
    });
  });

  it('opens the tab with an error and sends nothing', async () => {
    const { api } = await openNew();
    await openTab(/Working hours/);
    await press('Create');
    const field = screen.getByLabelText('First name');
    await waitFor(() => expect(field).toHaveFocus());
    expect(field).toBeVisible();
    expect(field).toBeInvalid();
    expect(screen.getByRole('tab', { name: 'Personal data (has errors)' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tab', { name: 'Working hours' })).toBeVisible();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('keeps the values of all tabs and sends them together', async () => {
    const { api } = await openNew();
    api.post.mockResolvedValue(olha);
    await userEvent.type(screen.getByLabelText('First name'), 'Olha');
    await openTab(/Procedures/);
    await press('Choose procedures');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Nail services' }));
    await openTab(/Working hours/);
    await userEvent.click(day('Friday'));
    await openTab(/Personal data/);
    expect(screen.getByLabelText('First name')).toHaveValue('Olha');
    await userEvent.type(screen.getByLabelText('Last name'), 'Bila');
    await userEvent.click(screen.getByRole('radio', { name: 'Manager' }));
    await press('Create');
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(api.post.mock.calls[0]![1]).toMatchObject({
      role: 'MANAGER',
      procedure_ids: [french.id],
      weekly_hours: suggested.slice(0, 4),
    });
  });

  it('explains the two roles that can be given', async () => {
    await openNew();
    const roles = screen.getAllByRole('radio');
    expect(roles.map((radio) => radio.getAttribute('aria-label'))).toEqual(['Employee', 'Manager']);
    expect(roles[0]).toHaveAccessibleDescription(/only their own working hours/);
    expect(roles[1]).toHaveAccessibleDescription(/cannot delete the business/);
  });

  it('suggests the hours of the business', async () => {
    await openNew({
      [url]: { ...business, working_hours: [workingHour(6, '11:00', '15:00')] },
    });
    await openTab(/Working hours/);
    expect(screen.getByRole('note')).toHaveTextContent('These are suggested hours');
    expect(day('Monday')).not.toBeChecked();
    expect(screen.getByLabelText('Saturday: opens at')).toHaveValue('11:00');
  });

  it('shows an error at a day with inverted hours', async () => {
    const { api } = await openNew();
    await userEvent.type(screen.getByLabelText('First name'), 'Olha');
    await userEvent.type(screen.getByLabelText('Last name'), 'Bila');
    await openTab(/Working hours/);
    await userEvent.selectOptions(screen.getByLabelText('Tuesday: opens at'), '18:00');
    await userEvent.selectOptions(screen.getByLabelText('Tuesday: closes at'), '09:00');
    await openTab(/Personal data/);
    await press('Create');
    await waitFor(() => expect(screen.getByLabelText('Tuesday: opens at')).toHaveFocus());
    expect(screen.getByLabelText('Tuesday: closes at')).toBeInvalid();
    expect(screen.getByLabelText('Monday: closes at')).not.toBeInvalid();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('rejects an unfinished date, and accepts none', async () => {
    const { api } = await openNew();
    api.post.mockResolvedValue(olha);
    await userEvent.type(screen.getByLabelText('First name'), 'Olha');
    await userEvent.type(screen.getByLabelText('Last name'), 'Bila');
    await type('Works since (optional)', '0101');
    await press('Create');
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a real date');
    await type('Works since (optional)', '');
    await press('Create');
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(api.post.mock.calls[0]![1]).toMatchObject({ start_date: undefined });
  });

  it('explains that there are no procedures', async () => {
    await openNew({ [`${url}/procedures`]: [] });
    await openTab(/Procedures/);
    expect(screen.getByText(/no procedures yet/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Create the first procedure' })).toHaveAttribute(
      'href',
      `${url}/procedures/new`,
    );
  });

  it('is not for employees', async () => {
    renderApp(<NewEmployee business_id={business.id} />, ({ get }) =>
      answer(get, staffAnswers({ current: { ...business, my_role: 'EMPLOYEE' } })),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('You have no access');
  });
});

describe('EditEmployee', () => {
  it('saves changes of two tabs together and confirms them', async () => {
    const { api } = await openEdit();
    const saved = { ...olha, position: 'Top stylist', weekly_hours: week.slice(0, 4) };
    api.patch.mockResolvedValue(saved);
    await type('Position', 'Top stylist');
    await openTab(/Working hours/);
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    await userEvent.click(day('Friday'));
    await press('Save');
    expect(await screen.findByText('Changes saved')).toBeVisible();
    expect(api.patch).toHaveBeenCalledExactlyOnceWith(`${url}/employees/${olha.id}`, {
      first_name: 'Olha',
      last_name: 'Bila',
      position: 'Top stylist',
      role: 'EMPLOYEE',
      phone: olha.phone,
      email: olha.email,
      start_date: '2026-01-15',
      bookable: true,
      is_active: true,
      procedure_ids: [],
      weekly_hours: week.slice(0, 4),
    });
    expect(day('Friday')).not.toBeChecked();
  });

  it('empties texts and dates', async () => {
    const { api } = await openEdit();
    api.patch.mockResolvedValue(olha);
    for (const label of ['Position', 'Phone', 'Email', 'Works since (optional)']) {
      await type(label, '');
    }
    await press('Save');
    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    expect(api.patch.mock.calls[0]![1]).toMatchObject({
      position: null,
      phone: null,
      email: null,
      start_date: null,
    });
  });

  it('stores suggested hours only when the user has seen them', async () => {
    const { api } = await openEdit({ ...olha, weekly_hours: [] });
    api.patch.mockResolvedValue({ ...olha, weekly_hours: [] });
    await type('Position', 'Boss');
    await press('Save');
    await waitFor(() => expect(api.patch).toHaveBeenCalledOnce());
    expect(api.patch.mock.calls[0]![1]).not.toHaveProperty('weekly_hours');
    await openTab(/Working hours/);
    expect(screen.getByRole('note')).toHaveTextContent('suggested');
    expect(api.patch).toHaveBeenCalledOnce();
    await press('Save');
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(2));
    expect(api.patch.mock.calls[1]![1]).toMatchObject({ weekly_hours: suggested });
  });

  it('keeps a week without working days as it was saved', async () => {
    const { api } = await openEdit({ ...olha, weekly_hours: week.slice(0, 1) });
    const saved = { ...olha, weekly_hours: [] };
    api.patch.mockResolvedValue(saved);
    answer(api.get, staffAnswers({ employees: [anna, saved] }));
    await openTab(/Working hours/);
    await userEvent.click(day('Monday'));
    await press('Save');
    expect(await screen.findByText('Changes saved')).toBeVisible();
    expect(day('Monday')).not.toBeChecked();
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    await openTab(/Personal data/);
    await type('Position', 'Boss');
    await press('Save');
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(2));
    expect(api.patch.mock.calls[1]![1]).toMatchObject({ position: 'Boss', weekly_hours: [] });
  });

  it('chooses a whole category, shows prices and clears the choice', async () => {
    const { api } = await openEdit({ ...olha, procedure_ids: [haircut.id] });
    api.patch.mockResolvedValue(olha);
    await openTab(/Procedures/);
    const list = () => within(screen.getByRole('list', { name: 'Chosen procedures' }));
    expect(list().getByText('Haircut (inactive)').closest('li')).toHaveTextContent('Free');
    await press('Choose procedures');
    await userEvent.type(screen.getByRole('searchbox'), 'французький');
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Nail services',
      'Французький манікюр',
    ]);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Nail services' }));
    expect(screen.getByText('Chosen: 2')).toBeVisible();
    expect(list().getByText(french.name).closest('li')).toHaveTextContent('from 1000.00 UAH');
    await press('Clear all');
    expect(screen.getByText('Chosen: 0')).toBeVisible();
    await press('Save');
    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    expect(api.patch.mock.calls[0]![1]).toMatchObject({ procedure_ids: [] });
  });

  it('tells which visits are in the way and keeps the values', async () => {
    const { api } = await openEdit();
    api.patch.mockRejectedValue(inTheWay);
    await userEvent.click(screen.getByRole('switch', { name: 'Active' }));
    await openTab(/Working hours/);
    await userEvent.click(day('Friday'));
    await press('Save');
    const alert = await findToast('error');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(alert).toHaveTextContent('Visits: 2');
    // In the timezone of the business.
    expect(alert).toHaveTextContent('March 2, 2026 at 10:00');
    expect(day('Friday')).not.toBeChecked();
    expect(screen.getByRole('switch', { name: 'Active', hidden: true })).not.toBeChecked();
  });

  it('lets an employee change only their own hours', async () => {
    const me = { ...olha, user_id: user.id };
    const { api } = await openEdit(me, { current: { ...business, my_role: 'EMPLOYEE' } });
    api.patch.mockResolvedValue(me);
    expect(screen.getByRole('tab', { name: 'Working hours' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await userEvent.click(day('Monday'));
    await press('Save');
    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    expect(api.patch.mock.calls[0]![1]).toEqual({ weekly_hours: week.slice(1) });
    await openTab(/Personal data/);
    for (const label of ['First name', 'Position', 'Phone', 'Email']) {
      expect(screen.getByLabelText(label)).toBeDisabled();
    }
    await openTab(/Procedures/);
    expect(screen.getByRole('button', { name: 'Choose procedures' })).toBeDisabled();
    expect(screen.queryByText('Access to the business')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete employee' })).not.toBeInTheDocument();
  });

  it('is read-only on the page of a colleague', async () => {
    await openEdit(
      { ...olha, weekly_hours: [] },
      { current: { ...business, my_role: 'EMPLOYEE' } },
    );
    expect(screen.getByLabelText('First name')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    await openTab(/Working hours/);
    expect(screen.getByText('The working hours are not set yet')).toBeVisible();
  });

  it("protects the owner's own role and status", async () => {
    const { api } = await openEdit(anna, { current: { ...business, type: 'MASTER' } });
    api.patch.mockResolvedValue(anna);
    expect(screen.getByLabelText('Role')).toHaveValue('Owner');
    expect(screen.getByLabelText('Role')).toBeDisabled();
    expect(screen.getByRole('switch', { name: 'Active' })).toBeDisabled();
    expect(screen.getByRole('switch', { name: /book this employee/ })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Delete employee' })).not.toBeInTheDocument();
    expect(screen.queryByText('Access to the business')).not.toBeInTheDocument();
    await type('Position', 'Founder');
    await press('Save');
    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    const sent = api.patch.mock.calls[0]![1] as object;
    expect(sent).toMatchObject({ position: 'Founder' });
    expect(sent).not.toHaveProperty('role');
    expect(sent).not.toHaveProperty('is_active');
  });

  it('does not let a manager change the owner, or their own role', async () => {
    const current = { ...business, my_role: 'MANAGER' as const };
    const owner = { ...anna, user_id: business.id };
    const app = renderApp(
      <EditEmployee business_id={business.id} employee_id={owner.id} />,
      ({ get }) => answer(get, staffAnswers({ current, employees: [owner] })),
    );
    expect(await screen.findByLabelText('First name')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    expect(app.api.patch).not.toHaveBeenCalled();
  });

  it('lets a manager change their own data, but not their role', async () => {
    await openEdit(
      { ...olha, role: 'MANAGER', user_id: user.id },
      { current: { ...business, my_role: 'MANAGER' } },
    );
    expect(screen.getByLabelText('First name')).toBeEnabled();
    for (const radio of screen.getAllByRole('radio')) expect(radio).toBeDisabled();
    expect(screen.getByRole('switch', { name: 'Active' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Delete employee' })).not.toBeInTheDocument();
  });

  it('says that an employee was not found', async () => {
    renderApp(<EditEmployee business_id={business.id} employee_id="x" />, ({ get }) =>
      answer(get, {
        ...staffAnswers(),
        [`${url}/employees/x`]: new ApiError('x', { status: 404 }),
      }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('This employee was not found');
  });
});

describe('deleting an employee', () => {
  it('asks first', async () => {
    const { api } = await openEdit();
    await press('Delete employee');
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Olha Bila will lose access');
    expect(dialog).toHaveTextContent('Past visits stay');
    expect(dialog).toHaveTextContent('cannot be undone');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(api.delete).not.toHaveBeenCalled();
  });

  it('opens the list', async () => {
    const { api } = await openEdit();
    api.delete.mockResolvedValue('');
    await press('Delete employee');
    await press('Delete');
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledExactlyOnceWith({
        pathname: '/businesses/[business_id]/employees',
        params: { business_id: business.id },
      }),
    );
    expect(api.delete).toHaveBeenCalledExactlyOnceWith(`${url}/employees/${olha.id}`);
  });

  it('tells which visits are in the way', async () => {
    const { api } = await openEdit();
    api.delete.mockRejectedValue(inTheWay);
    await press('Delete employee');
    await press('Delete');
    const alert = await findToast('error');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(alert).toHaveTextContent('Visits: 2');
    expect(alert).toHaveTextContent('March 2, 2026');
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe('inviting an employee', () => {
  const token = 'token'.repeat(9);
  const invite = {
    id: '9e5a7c91-3b4f-4a6c-8d85-0f1e2a3b4c0d',
    employee_id: olha.id,
    email: olha.email!,
    status: 'PENDING' as const,
    expires_at: '2026-03-09T08:00:00.000Z',
    created_at: '2026-03-02T08:00:00.000Z',
  };
  const link = () => screen.getByLabelText('Invite link');

  it('shows the link once, in the language of the page', async () => {
    const { api } = await openEdit();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', Object.assign(navigator, { clipboard: { writeText } }));
    api.post.mockResolvedValue({ ...invite, token });
    answer(api.get, staffAnswers({ employees: [anna, { ...olha, invite }] }));
    await press('Create an invite link');
    const address = `${window.location.origin}/en/invite/${token}`;
    await waitFor(() => expect(link()).toHaveValue(address));
    expect(api.post).toHaveBeenCalledExactlyOnceWith(`${url}/employees/${olha.id}/invite`);
    expect(link()).toHaveAccessibleDescription(/Send it to the employee yourself/);
    expect(screen.getByText(/olha@example.com is waiting until March 9, 2026/)).toBeVisible();
    await press('Copy the link');
    expect(await screen.findByText('Copied')).toBeVisible();
    expect(writeText).toHaveBeenCalledExactlyOnceWith(address);
    writeText.mockRejectedValue(new Error('Denied'));
    await press('Copy the link');
    expect(await screen.findByText(/copy it by hand/)).toBeVisible();
  });

  it('has no link after a reload, and offers a new one or to revoke it', async () => {
    const { api } = await openEdit({ ...olha, invite });
    expect(screen.getByText(/is waiting until March 9, 2026/)).toBeVisible();
    expect(screen.queryByLabelText('Invite link')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create a new link' })).toBeEnabled();
    api.delete.mockResolvedValue('');
    const revoked = { ...olha, invite: { ...invite, status: 'REVOKED' as const } };
    answer(api.get, staffAnswers({ employees: [anna, revoked] }));
    await press('Revoke the invite');
    expect(await screen.findByRole('button', { name: 'Create an invite link' })).toBeEnabled();
    expect(api.delete).toHaveBeenCalledExactlyOnceWith(`${url}/employees/${olha.id}/invite`);
  });

  it.each([
    [{ user_id: business.id }, 'has joined with their own account'],
    [{ is_active: false }, 'The employee is inactive'],
    [{ email: null }, 'Add an email and save'],
  ])('offers no link for %o', async (changes, text) => {
    await openEdit({ ...olha, ...changes });
    expect(screen.getByText(new RegExp(text))).toBeVisible();
    expect(screen.queryByRole('button', { name: /link/ })).not.toBeInTheDocument();
  });

  it('shows that the employee has joined in the meantime', async () => {
    const { api } = await openEdit();
    api.post.mockRejectedValue(new ApiError('x', { status: 409, code: 'EMPLOYEE_HAS_ACCOUNT' }));
    answer(api.get, staffAnswers({ employees: [anna, { ...olha, user_id: business.id }] }));
    await press('Create an invite link');
    expect(await screen.findByText(/has joined with their own account/)).toBeVisible();
  });
});
