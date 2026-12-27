import type { AdminBusinessItem } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { answer } from '@/test/business';
import { renderApp } from '@/test/render';
import { AdminBusinessList } from './AdminBusinessList';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

const item = (id: string, values: Partial<AdminBusinessItem> = {}): AdminBusinessItem => ({
  id,
  name: `Salon ${id}`,
  type: 'SALON',
  category: { en: 'Nail services', ua: 'Нігтьовий сервіс' },
  city: { en: 'Lviv', ua: 'Львів' },
  submitted_at: '2026-01-05T08:00:00.000Z',
  approved_before: false,
  ...values,
});
const page = (items: AdminBusinessItem[], total = items.length, number = 1) => ({
  items,
  total,
  page: number,
  page_size: 1,
});

describe('AdminBusinessList', () => {
  it('links each business, in the given order, and marks changed ones', async () => {
    renderApp(<AdminBusinessList />, ({ get }) =>
      answer(get, { '/admin/businesses': page([item('a'), item('b', { approved_before: true })]) }),
    );
    expect(await screen.findByText('Waiting: 2')).toBeVisible();
    const [first, second] = screen.getAllByRole('link');
    expect(first).toHaveAttribute('href', '/admin/businesses/a');
    expect(first).toHaveTextContent('Salon · Nail services · Lviv');
    expect(first).toHaveTextContent('Sent January 5, 2026');
    expect(first).not.toHaveTextContent('Changed after approval');
    expect(second).toHaveTextContent('Changed after approval');
  });

  it('uses the language of the page', async () => {
    renderApp(
      <AdminBusinessList />,
      ({ get }) => answer(get, { '/admin/businesses': page([item('a', { city: null })]) }),
      'ua',
    );
    expect(await screen.findByRole('link')).toHaveTextContent('Салон · Нігтьовий сервіс');
  });

  it('loads the next page', async () => {
    const { api } = renderApp(<AdminBusinessList />, ({ get }) =>
      get
        .mockResolvedValueOnce(page([item('a')], 2))
        .mockResolvedValueOnce(page([item('b')], 2, 2)),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Show more' }));
    expect(await screen.findByRole('link', { name: /Salon b/ })).toBeVisible();
    expect(api.get).toHaveBeenLastCalledWith('/admin/businesses', { params: { page: 2 } });
  });

  it('says that nothing waits', async () => {
    renderApp(<AdminBusinessList />, ({ get }) => get.mockResolvedValue(page([])));
    expect(await screen.findByText('No business is waiting for approval')).toBeVisible();
  });

  it('offers to try again after a failure', async () => {
    const { api } = renderApp(<AdminBusinessList />, ({ get }) =>
      get.mockRejectedValue(new ApiError('Network Error')),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the data');
    api.get.mockResolvedValue(page([item('a')]));
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('link')).toBeVisible();
  });
});
