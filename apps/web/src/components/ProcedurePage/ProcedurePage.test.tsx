import type { StaffProcedure } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storeTokens } from '@/lib/api';
import { answer, business } from '@/test/business';
import { router } from '@/test/navigation';
import { authResult, renderApp } from '@/test/render';
import { anna, french, groups, haircut, ira, olha, staffAnswers } from '@/test/staff';
import { EditProcedure, NewProcedure } from './ProcedurePage';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

const url = `/businesses/${business.id}`;
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const choose = async (field: string, option: string | RegExp) => {
  await press(field);
  await userEvent.click(screen.getByRole('option', { name: option }));
};
const offered = async (field: string) => {
  await press(field);
  const options = within(screen.getByRole('listbox'))
    .getAllByRole('option')
    .map((option) => option.textContent);
  await press(field);
  return options;
};
const select = (label: string, value: string) =>
  userEvent.selectOptions(screen.getByLabelText(label), value);
const box = (name: string | RegExp) => screen.getByRole('checkbox', { name });
const openNew = async (values: Record<string, unknown> = {}) => {
  const app = renderApp(<NewProcedure business_id={business.id} />, ({ get }) =>
    answer(get, { ...staffAnswers(), ...values }),
  );
  await screen.findByLabelText('Name');
  return app;
};
const openEdit = async (procedure: StaffProcedure = french) => {
  const app = renderApp(
    <EditProcedure business_id={business.id} procedure_id={procedure.id} />,
    ({ get }) => answer(get, staffAnswers({ procedures: [procedure] })),
  );
  await screen.findByLabelText('Name');
  return app;
};
const fill = async (price = '800') => {
  await choose('Category', 'Nail services');
  await choose('Group', 'Manicure');
  await userEvent.type(screen.getByLabelText('Name'), ' Classic ');
  await select('Duration: h', '1');
  await select('Duration: min', '30');
  if (price) await userEvent.type(screen.getByLabelText('Price, UAH'), price);
};

describe('NewProcedure', () => {
  it('creates a procedure performed by all active employees and opens the list', async () => {
    const { api } = await openNew();
    api.post.mockResolvedValue(french);
    await fill();
    await press('Create');
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith({
        pathname: '/businesses/[business_id]/procedures',
        params: { business_id: business.id },
      }),
    );
    expect(api.post).toHaveBeenCalledExactlyOnceWith(`${url}/procedures`, {
      group_id: groups.manicure,
      name: 'Classic',
      duration_min: 90,
      buffer_after_min: 0,
      price_type: 'FIXED',
      price: 80000,
      online_booking: true,
      employee_ids: [anna.id, olha.id],
    });
  });

  it.each([
    ['0.29', 29],
    ['1000.1', 100010],
    ['1000.50', 100050],
    ['1000,50', 100050],
  ])('sends the price %s as %i', async (typed, price) => {
    const { api } = await openNew();
    api.post.mockResolvedValue(french);
    await fill(typed);
    await press('Create');
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(api.post.mock.calls[0]![1]).toMatchObject({ price });
  });

  it('sends no price for a free procedure', async () => {
    const { api } = await openNew();
    api.post.mockResolvedValue(french);
    await fill('15');
    await userEvent.click(screen.getByRole('radio', { name: 'Free' }));
    expect(screen.queryByLabelText('Price, UAH')).not.toBeInTheDocument();
    await press('Create');
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    const sent = api.post.mock.calls[0]![1] as { price?: number };
    expect(sent).toMatchObject({ price_type: 'FREE' });
    expect(sent.price).toBeUndefined();
  });

  it('offers the groups of the chosen category only', async () => {
    await openNew();
    expect(screen.getByRole('button', { name: 'Group' })).toBeDisabled();
    await choose('Category', 'Nail services');
    expect(await offered('Group')).toEqual(['Manicure', 'Other']);
    await choose('Group', 'Manicure');
    // The same category again changes nothing.
    await choose('Category', 'Nail services');
    expect(screen.getByRole('button', { name: 'Group' })).toHaveTextContent('Manicure');
    await choose('Category', 'Hair');
    expect(screen.getByRole('button', { name: 'Group' })).toHaveTextContent('Choose');
    expect(await offered('Group')).toEqual(['Haircuts']);
  });

  it('shows an error at each missing field and sends nothing', async () => {
    const { api } = await openNew();
    await choose('Category', 'Hair');
    await press('Create');
    await screen.findByText('Choose a group');
    expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toEqual([
      'Choose a group',
      'Enter a name, up to 120 characters',
      'Choose a duration, up to 24 hours',
      'Enter a price greater than 0',
    ]);
    expect(screen.getByRole('button', { name: 'Group' })).toHaveFocus();
    expect(api.post).not.toHaveBeenCalled();
    await choose('Group', 'Haircuts');
    await waitFor(() => expect(screen.queryByText('Choose a group')).not.toBeInTheDocument());
  });

  it('warns that nobody performs it, and still saves', async () => {
    const { api } = await openNew();
    api.post.mockResolvedValue(french);
    const warning = /Clients cannot book it online until/;
    expect(screen.queryByText(warning)).not.toBeInTheDocument();
    await userEvent.click(box('All employees'));
    expect(screen.getByText(warning)).toBeVisible();
    await userEvent.click(screen.getByRole('switch', { name: 'Clients can book it online' }));
    expect(screen.queryByText(warning)).not.toBeInTheDocument();
    await fill();
    await press('Create');
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(api.post.mock.calls[0]![1]).toMatchObject({ employee_ids: [], online_booking: false });
  });

  it('chooses performers one by one or all of them', async () => {
    await openNew();
    expect(box('All employees')).toBeChecked();
    // An inactive employee is not offered.
    expect(screen.queryByRole('checkbox', { name: /Ira/ })).not.toBeInTheDocument();
    expect(box(/Anna Koval/).closest('li')).toHaveTextContent('Owner');
    await userEvent.click(box(/Olha Bila/));
    expect(box('All employees')).toBePartiallyChecked();
    await userEvent.click(box('All employees'));
    expect(box(/Olha Bila/)).toBeChecked();
    expect(box(/Anna Koval/)).toBeChecked();
  });

  it('keeps the values when saving fails', async () => {
    const { api } = await openNew();
    api.post.mockRejectedValue(new ApiError('x', { status: 422, code: 'GROUP_NOT_AVAILABLE' }));
    await fill();
    await press('Create');
    expect(await screen.findByRole('alert')).toHaveTextContent('no longer available');
    expect(screen.getByLabelText('Name')).toHaveValue(' Classic ');
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('tells an employee that they have no access', async () => {
    renderApp(<NewProcedure business_id={business.id} />, ({ get }) =>
      answer(get, staffAnswers({ current: { ...business, my_role: 'EMPLOYEE' } })),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('You have no access to this page');
    expect(screen.getByRole('link', { name: business.name })).toHaveAttribute('href', url);
    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument();
  });

  it('offers to load again what is missing', async () => {
    const { api } = renderApp(<NewProcedure business_id={business.id} />, ({ get }) =>
      answer(get, { ...staffAnswers(), '/catalog': new ApiError('Network Error') }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the data');
    answer(api.get, staffAnswers());
    await press('Try again');
    expect(await screen.findByLabelText('Name')).toBeVisible();
  });
});

describe('suggesting a category or group', () => {
  const dialog = () => within(screen.getByRole('dialog'));

  it('sends only the suggestion and keeps the procedure as it was typed', async () => {
    const { api } = await openNew();
    await fill();
    await press('Suggest a group');
    expect(dialog().getByRole('button', { name: 'Category of the group' })).toHaveTextContent(
      'Nail services',
    );
    api.post.mockResolvedValue({ id: 's' });
    await userEvent.type(dialog().getByLabelText('Suggested name'), 'Японський манікюр{Enter}');
    expect(await screen.findByText(/use the group “Other”/)).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.post).toHaveBeenCalledExactlyOnceWith(`${url}/catalog-suggestions`, {
      kind: 'GROUP',
      category_id: french.category.id,
      name: 'Японський манікюр',
      comment: undefined,
    });
    expect(router.replace).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Name')).toHaveValue(' Classic ');
    expect(screen.getByRole('button', { name: 'Group' })).toHaveTextContent('Manicure');
    expect(screen.getByLabelText('Price, UAH')).toHaveValue('800');
  });

  it('asks for a name and sends nothing', async () => {
    const { api } = await openNew();
    await press('Suggest a category');
    expect(dialog().queryByRole('button', { name: /Category/ })).not.toBeInTheDocument();
    await userEvent.click(dialog().getByRole('button', { name: 'Send' }));
    expect(await dialog().findByRole('alert')).toHaveTextContent('Enter a name');
    expect(dialog().getByLabelText('Suggested name')).toHaveFocus();
    expect(api.post).not.toHaveBeenCalled();
    await userEvent.type(dialog().getByLabelText('Suggested name'), 'Zoo');
    await userEvent.type(dialog().getByLabelText(/Comment/), 'For pets');
    api.post.mockResolvedValue({ id: 's' });
    await userEvent.click(dialog().getByRole('button', { name: 'Send' }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${url}/catalog-suggestions`, {
        kind: 'CATEGORY',
        category_id: undefined,
        name: 'Zoo',
        comment: 'For pets',
      }),
    );
  });

  it('asks for the category of a group', async () => {
    const { api } = await openNew();
    await press('Suggest a group');
    await userEvent.type(dialog().getByLabelText('Suggested name'), 'Zoo{Enter}');
    expect(await dialog().findByRole('alert')).toHaveTextContent('Choose a category');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('offers to choose what already exists', async () => {
    const { api } = await openNew();
    api.post.mockRejectedValue(new ApiError('x', { status: 409, code: 'ALREADY_IN_CATALOG' }));
    await choose('Category', 'Hair');
    await press('Suggest a group');
    await userEvent.type(dialog().getByLabelText('Suggested name'), 'haircuts{Enter}');
    expect(await dialog().findByRole('alert')).toHaveTextContent('already in the list');
    await userEvent.click(dialog().getByRole('button', { name: 'Choose “Haircuts”' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Group' })).toHaveTextContent('Haircuts');
  });

  it.each([
    ['ALREADY_SUGGESTED', 'You have already suggested this'],
    ['TOO_MANY_SUGGESTIONS', '10 of your suggestions'],
  ])('explains %s', async (code, text) => {
    const { api } = await openNew();
    api.post.mockRejectedValue(new ApiError('x', { status: 409, code }));
    await press('Suggest a category');
    await userEvent.type(dialog().getByLabelText('Suggested name'), 'Zoo{Enter}');
    expect(await dialog().findByRole('alert')).toHaveTextContent(text);
  });
});

describe('EditProcedure', () => {
  it('shows the stored values, saves a change and confirms it', async () => {
    const { api } = await openEdit({ ...french, employee_ids: [olha.id] });
    expect(screen.getByRole('switch', { name: 'Active' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Category' })).toHaveTextContent('Nail services');
    expect(screen.getByRole('button', { name: 'Group' })).toHaveTextContent('Manicure');
    expect(screen.getByRole('radio', { name: 'From' })).toBeChecked();
    expect(screen.getByLabelText('Price, UAH')).toHaveValue('1000');
    expect(box(/Olha Bila/)).toBeChecked();
    expect(box(/Anna Koval/)).not.toBeChecked();

    api.patch.mockResolvedValue({ ...french, duration_min: 75, employee_ids: [olha.id] });
    await select('Duration: min', '15');
    await press('Save');
    expect(await screen.findByText('Changes saved')).toBeVisible();
    expect(api.patch).toHaveBeenCalledExactlyOnceWith(`${url}/procedures/${french.id}`, {
      group_id: groups.manicure,
      name: french.name,
      duration_min: 75,
      buffer_after_min: 0,
      price_type: 'FROM',
      price: 100000,
      online_booking: true,
      status: 'ACTIVE',
      employee_ids: [olha.id],
    });
    expect(screen.getByLabelText('Duration: min')).toHaveValue('15');
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('keeps an unusual duration, an inactive performer and a group that is gone', async () => {
    const gone = { id: haircut.id, name: { en: 'Old group', ua: 'Стара група' } };
    const procedure = {
      ...french,
      duration_min: 47,
      group: gone,
      group_id: gone.id,
      employee_ids: [ira.id],
    };
    const { api } = await openEdit(procedure);
    api.patch.mockResolvedValue(procedure);
    expect(screen.getByLabelText('Duration: min')).toHaveValue('47');
    expect(box(/Ira Chorna/)).toBeChecked();
    expect(box(/Ira Chorna/).closest('li')).toHaveTextContent('Inactive');
    expect(screen.getByRole('button', { name: 'Group' })).toHaveTextContent(
      'Old group (no longer offered)',
    );
    await press('Save');
    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    expect(api.patch.mock.calls[0]![1]).toMatchObject({
      duration_min: 47,
      group_id: gone.id,
      employee_ids: [ira.id],
    });
    await userEvent.click(box(/Ira Chorna/));
    expect(box(/Ira Chorna/)).not.toBeChecked();
  });

  it('switches off, and keeps the values after a failure', async () => {
    const { api } = await openEdit();
    api.patch.mockRejectedValue(new ApiError('Network Error'));
    await userEvent.click(screen.getByRole('switch', { name: 'Active' }));
    await press('Save');
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    expect(api.patch.mock.calls[0]![1]).toMatchObject({ status: 'INACTIVE' });
    expect(screen.getByRole('switch', { name: 'Active' })).not.toBeChecked();
  });

  it('says that a procedure was not found', async () => {
    renderApp(<EditProcedure business_id={business.id} procedure_id="x" />, ({ get }) =>
      answer(get, {
        ...staffAnswers(),
        [`${url}/procedures/x`]: new ApiError('x', { status: 400 }),
      }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('This procedure was not found');
    expect(screen.getByRole('link', { name: 'Procedures' })).toHaveAttribute(
      'href',
      `${url}/procedures`,
    );
  });
});

describe('deleting a procedure', () => {
  it('asks first and sends nothing when it is cancelled', async () => {
    const { api } = await openEdit();
    await press('Delete procedure');
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(french.name);
    expect(dialog).toHaveTextContent('Existing visits stay');
    expect(dialog).toHaveTextContent('cannot be undone');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(api.delete).not.toHaveBeenCalled();
  });

  it('opens the list', async () => {
    const { api } = await openEdit();
    api.delete.mockResolvedValue('');
    await press('Delete procedure');
    await press('Delete');
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledExactlyOnceWith({
        pathname: '/businesses/[business_id]/procedures',
        params: { business_id: business.id },
      }),
    );
    expect(api.delete).toHaveBeenCalledExactlyOnceWith(`${url}/procedures/${french.id}`);
  });

  it('shows a failure and stays', async () => {
    const { api } = await openEdit();
    api.delete.mockRejectedValue(new ApiError('Network Error'));
    await press('Delete procedure');
    await press('Delete');
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    expect(router.replace).not.toHaveBeenCalled();
  });
});
