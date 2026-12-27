import type { AdminSuggestion, CatalogTree } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { answer, catalog, category_id } from '@/test/business';
import { renderApp } from '@/test/render';
import { findToast, toasts } from '@/test/toasts';
import { AdminSuggestions } from './AdminSuggestions';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

const laser: AdminSuggestion = {
  id: '7c3e5a79-1f2d-4e4a-8b63-8d9c0e1f2a3b',
  kind: 'GROUP',
  name: 'Лазер',
  comment: 'Many ask for it',
  category: { id: category_id, name: { en: 'Nail services', ua: 'Нігтьовий сервіс' } },
  nearest_category: null,
  created_at: '2026-01-05T08:00:00.000Z',
  business: { name: 'Nails by Anna' },
};
const tattoo: AdminSuggestion = {
  ...laser,
  id: '8d4f6b80-2a3e-4f5b-9c74-9e0d1f2a3b4c',
  kind: 'CATEGORY',
  name: 'Tattoo Art',
  comment: null,
  category: null,
  nearest_category: laser.category,
};
const group = { id: '9e5a7c91-3b4f-4a6c-8d85-0f1e2a3b4c0d', slug: 'laser', name: 'Laser removal' };
const tree: CatalogTree = [{ ...catalog[0]!, groups: [group] }, catalog[1]!];
const answersOf = (...items: AdminSuggestion[]) => ({
  '/catalog': tree,
  '/admin/catalog-suggestions': { items, total: items.length, page: 1, page_size: 20 },
});
const open = async () => {
  const app = renderApp(<AdminSuggestions />, ({ get }) => answer(get, answersOf(laser, tattoo)));
  await screen.findByRole('heading', { name: laser.name });
  return app;
};
const choose = ({ name }: AdminSuggestion, button: string) =>
  userEvent.click(
    within(screen.getByRole('heading', { name }).closest('li')!).getByRole('button', {
      name: button,
    }),
  );
const send = (name: string) =>
  userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }));
const refused = (code: string, status = 409) => new ApiError('x', { status, code });
const [EN, UA, SLUG] = ['Name in English', 'Name in Ukrainian', 'Web address'];

describe('AdminSuggestions', () => {
  it('lists the suggestions with the business they come from', async () => {
    await open();
    expect(screen.getByText('Waiting: 2')).toBeVisible();
    const [first, second] = screen.getAllByRole('listitem');
    expect(first).toHaveTextContent('Group in “Nail services”');
    expect(first).toHaveTextContent('Comment: Many ask for it');
    expect(first).toHaveTextContent('Nails by Anna, January 5, 2026');
    expect(first).not.toHaveTextContent('Closest category');
    expect(second).toHaveTextContent('Category');
    expect(second).toHaveTextContent('Closest category: Nail services');
  });

  it('prepares the form from a Ukrainian text and lets the slug follow the English name', async () => {
    const { api } = await open();
    await choose(laser, 'Add');
    expect(screen.getByLabelText(UA)).toHaveValue('Лазер');
    expect(screen.getByLabelText(EN)).toHaveValue('');
    expect(screen.getByLabelText(SLUG)).toHaveValue('');
    await userEvent.type(screen.getByLabelText(EN), 'Laser hair');
    expect(screen.getByLabelText(SLUG)).toHaveValue('laser-hair');
    await userEvent.type(screen.getByLabelText(SLUG), '-removal');
    await userEvent.type(screen.getByLabelText(EN), ' removal now');
    expect(screen.getByLabelText(SLUG)).toHaveValue('laser-hair-removal');
    api.post.mockResolvedValue('');
    answer(api.get, answersOf(tattoo));
    await send('Add');
    expect(await findToast('success')).toHaveTextContent('Лазер');
    expect(api.post).toHaveBeenCalledExactlyOnceWith(
      `/admin/catalog-suggestions/${laser.id}/decision`,
      {
        action: 'ADD',
        name: { en: 'Laser hair removal now', ua: 'Лазер' },
        slug: 'laser-hair-removal',
      },
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Лазер' })).not.toBeInTheDocument();
    expect(screen.getByText('Waiting: 1')).toBeVisible();
  });

  it('puts another text into the English name, and needs both names', async () => {
    const { api } = await open();
    await choose(tattoo, 'Add');
    expect(screen.getByLabelText(EN)).toHaveValue('Tattoo Art');
    expect(screen.getByLabelText(SLUG)).toHaveValue('tattoo-art');
    await send('Add');
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a name');
    expect(screen.getByLabelText(UA)).toBeInvalid();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('shows a taken slug at its field, each time, and keeps the values', async () => {
    const { api } = await open();
    api.post.mockImplementation(() => Promise.reject(refused('SLUG_TAKEN')));
    await choose(tattoo, 'Add');
    await userEvent.type(screen.getByLabelText(UA), 'Тату');
    for (const times of [1, 2]) {
      await send('Add');
      await waitFor(() => expect(api.post).toHaveBeenCalledTimes(times));
      await waitFor(() => expect(screen.getByLabelText(SLUG)).toBeInvalid());
      expect(screen.getByRole('alert')).toHaveTextContent('already taken');
    }
    expect(screen.getByLabelText(UA)).toHaveValue('Тату');
    expect(toasts('error')).toEqual([]);
  });

  it('names the suggestion that was answered, also when another one was sent meanwhile', async () => {
    const { api } = await open();
    const finish: (() => void)[] = [];
    api.post.mockImplementation(() => new Promise<void>((resolve) => finish.push(resolve)));
    await choose(laser, 'Reject');
    await userEvent.type(screen.getByRole('textbox'), 'Too rare');
    await send('Reject');
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
    await choose(tattoo, 'Reject');
    await userEvent.type(screen.getByRole('textbox'), 'Too rare');
    await send('Reject');
    await waitFor(() => expect(finish).toHaveLength(2));
    finish[0]!();
    expect(await findToast('success')).toHaveTextContent(laser.name);
  });

  it('points to an existing group of any category', async () => {
    const { api } = await open();
    api.post.mockResolvedValue('');
    await choose(laser, 'Use an existing one');
    await send('Save');
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose an entry');
    await userEvent.click(screen.getByRole('button', { name: 'Group' }));
    await userEvent.click(await screen.findByRole('option', { name: /Laser removal/ }));
    await send('Save');
    await findToast('success');
    expect(api.post.mock.lastCall![1]).toEqual({ action: 'USE_EXISTING', target_id: group.id });
  });

  it('offers categories for a category and explains an entry that is gone', async () => {
    const { api } = await open();
    api.post.mockRejectedValue(refused('RESULT_NOT_AVAILABLE', 422));
    await choose(tattoo, 'Use an existing one');
    await userEvent.click(screen.getByRole('button', { name: 'Category' }));
    expect(screen.queryByRole('option', { name: /Laser/ })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('option', { name: 'Hair' }));
    await send('Save');
    expect(await findToast('error')).toHaveTextContent('no longer in the catalog');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeVisible();
  });

  it('rejects only with a reason', async () => {
    const { api } = await open();
    api.post.mockResolvedValue('');
    await choose(laser, 'Reject');
    await send('Reject');
    expect(await screen.findByRole('alert')).toHaveTextContent('Write the reason');
    expect(api.post).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText('Reason'), 'Too rare');
    await send('Reject');
    await findToast('success');
    expect(api.post.mock.lastCall![1]).toEqual({ action: 'REJECT', reason: 'Too rare' });
  });

  it('says that somebody else has answered and loads the list again', async () => {
    const { api } = await open();
    api.post.mockRejectedValue(refused('SUGGESTION_DECIDED'));
    answer(api.get, answersOf(tattoo));
    await choose(laser, 'Reject');
    await userEvent.type(screen.getByLabelText('Reason'), 'No');
    await send('Reject');
    expect(await findToast('error')).toHaveTextContent('Somebody has already answered');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Лазер' })).not.toBeInTheDocument(),
    );
  });

  it('says that nothing waits', async () => {
    renderApp(<AdminSuggestions />, ({ get }) => answer(get, answersOf()));
    expect(await screen.findByText('No suggestion is waiting for an answer')).toBeVisible();
  });
});
