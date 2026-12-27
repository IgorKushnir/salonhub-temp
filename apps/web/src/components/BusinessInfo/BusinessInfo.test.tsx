import { ApiError } from '@salonhub/shared/api';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storeTokens } from '@/lib/api';
import { answer, answers, business, category_id } from '@/test/business';
import { authResult, renderApp } from '@/test/render';
import { findToast, toasts } from '@/test/toasts';
import { BusinessInfo } from './BusinessInfo';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const full = {
  ...business,
  description: 'Text',
  phones: [{ number: '+380501234567', label: 'Desk' }],
  social_links: { instagram: 'https://instagram.com/anna' },
};
const open = async (current: typeof business = full) => {
  const app = renderApp(<BusinessInfo business_id={current.id} />, ({ get }) =>
    answer(get, answers(current)),
  );
  await screen.findByRole('radio', { name: 'Nail services' });
  return app;
};
const save = () => press('Save');
const type = async (label: string, text: string) => {
  await userEvent.clear(screen.getByLabelText(label));
  if (text) await userEvent.type(screen.getByLabelText(label), text);
};

describe('BusinessInfo', () => {
  it('saves changes and confirms them', async () => {
    const { api } = await open();
    api.patch.mockResolvedValue({ ...full, name: 'New name' });
    await type('Business name', 'New name');
    await save();
    expect(await findToast('success')).toHaveTextContent('Changes saved');
    expect(api.patch).toHaveBeenCalledWith(`/businesses/${business.id}`, {
      type: 'SALON',
      name: 'New name',
      slug: 'nails-by-anna',
      category_id,
      description: 'Text',
      phones: full.phones,
      social_links: full.social_links,
    });
    // The confirmation is about the saved values only.
    await type('Business name', 'Again');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('changes the type and hints that the owner becomes bookable', async () => {
    const { api } = await open();
    api.patch.mockResolvedValue({ ...full, type: 'MASTER' });
    const hint = 'Clients will be able to book the owner';
    expect(screen.queryByText(hint)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Solo master' }));
    expect(screen.getByText(hint)).toBeVisible();
    await save();
    expect(await findToast('success')).toBeVisible();
    expect(api.patch.mock.calls[0]![1]).toMatchObject({ type: 'MASTER' });
    expect(screen.getByRole('radio', { name: 'Solo master' })).toBeChecked();
  });

  it('adds two phones and removes the first', async () => {
    const { api } = await open(business);
    api.patch.mockResolvedValue(business);
    await press('Add a phone');
    await userEvent.type(screen.getByLabelText('Phone 1'), '0501111111');
    await press('Add a phone');
    await userEvent.type(screen.getByLabelText('Phone 2'), '0502222222');
    await press('Remove phone 1');
    expect(screen.queryByLabelText('Phone 2')).not.toBeInTheDocument();
    await save();
    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    expect(api.patch.mock.calls[0]![1]).toMatchObject({ phones: [{ number: '+380502222222' }] });
  });

  it('shows an incomplete phone at its row and sends nothing', async () => {
    const { api } = await open();
    await press('Add a phone');
    await userEvent.type(screen.getByLabelText('Phone 2'), '05012');
    await save();
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter the full phone number');
    expect(screen.getByLabelText('Phone 2')).toBeInvalid();
    expect(screen.getByLabelText('Phone 1')).not.toBeInvalid();
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('moves to the first error after a refused save', async () => {
    await open();
    await press('Add a phone');
    await type('Website', 'anna.example');
    await save();
    await waitFor(() => expect(screen.getByLabelText('Phone 2')).toHaveFocus());
  });

  it('keeps what was typed while saving', async () => {
    const { api } = await open();
    let finish: (saved: typeof full) => void = () => {};
    api.patch.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await type('Business name', ' New name');
    await save();
    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    await type('Description', 'Longer text');
    await act(async () => finish({ ...full, name: 'New name' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled());
    expect(screen.getByLabelText('Description')).toHaveValue('Longer text');
    expect(screen.getByLabelText('Business name')).toHaveValue('New name');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('allows 10 phones', async () => {
    await open({ ...full, phones: Array(10).fill(full.phones[0]) as typeof full.phones });
    expect(screen.queryByRole('button', { name: 'Add a phone' })).not.toBeInTheDocument();
  });

  it('removes a cleared link and description', async () => {
    const { api } = await open();
    api.patch.mockResolvedValue({ ...full, description: null, social_links: {} });
    await type('Instagram', '');
    await type('Description', '');
    await save();
    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    expect(api.patch.mock.calls[0]![1]).toMatchObject({ description: null, social_links: {} });
    expect(screen.getByLabelText('Instagram')).toHaveValue('');
  });

  it('explains a wrong link', async () => {
    const { api } = await open();
    await type('Website', 'anna.example');
    await save();
    expect(await screen.findByRole('alert')).toHaveTextContent('starts with https://');
    expect(screen.getByLabelText('Website')).toBeInvalid();
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('keeps the entered values when saving fails', async () => {
    const { api } = await open();
    api.patch.mockRejectedValue(new ApiError('Network Error'));
    await type('Business name', 'New name');
    await save();
    expect(await findToast('error')).toHaveTextContent('Something went wrong');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Business name')).toHaveValue('New name');
  });

  it('shows a taken address at its field', async () => {
    const { api } = await open();
    api.patch.mockRejectedValue(new ApiError('x', { status: 409, code: 'SLUG_TAKEN' }));
    await type('Web address', 'second');
    await save();
    expect(await screen.findByRole('alert')).toHaveTextContent('already taken');
    expect(screen.getByLabelText('Web address')).toBeInvalid();
    expect(toasts('error')).toEqual([]);
  });

  it('keeps a category that is no longer offered', async () => {
    const { api } = await open({ ...full, category_id: business.id });
    api.patch.mockResolvedValue(full);
    expect(screen.getByRole('radio', { name: /Current category/ })).toBeChecked();
    await save();
    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    expect(api.patch.mock.calls[0]![1]).toMatchObject({ category_id: business.id });
  });
});

describe('changes of an approved business', () => {
  const approved = { ...full, status: 'PUBLISHED' as const };
  const waiting = { ...approved, description: 'New text', status: 'PENDING_REVIEW' as const };

  it('warns before a change that needs a new approval, and saves after a confirmation', async () => {
    const { api } = await open(approved);
    api.patch.mockResolvedValue(waiting);
    answer(api.get, answers(waiting));
    await type('Description', 'New text');
    await save();
    expect(await screen.findByRole('dialog')).toHaveTextContent('clients will not find');
    expect(api.patch).not.toHaveBeenCalled();
    await press('Save and send');
    expect(await findToast('success')).toHaveTextContent('is waiting for approval');
    expect(api.patch.mock.calls[0]![1]).toMatchObject({ description: 'New text' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('sends nothing and keeps the values when the warning is cancelled', async () => {
    const { api } = await open(approved);
    await type('Business name', 'New name');
    await save();
    await screen.findByRole('dialog');
    await press('Cancel');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.patch).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Business name')).toHaveValue('New name');
  });

  it('saves other fields without a warning', async () => {
    const { api } = await open(approved);
    api.patch.mockResolvedValue(approved);
    await type('Website', 'https://anna.example');
    await save();
    expect(await findToast('success')).toHaveTextContent(/^Changes saved$/);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes the warning when saving fails', async () => {
    const { api } = await open(approved);
    api.patch.mockRejectedValue(new ApiError('Network Error'));
    await type('Business name', 'New name');
    await save();
    await screen.findByRole('dialog');
    await press('Save and send');
    expect(await findToast('error')).toHaveTextContent('Something went wrong');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Business name')).toHaveValue('New name');
  });
});
