import { ApiError } from '@salonhub/shared/api';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTokens, storeTokens } from '@/lib/api';
import { router } from '@/test/navigation';
import { answer, answers, business, listOf, other } from '@/test/business';
import { authResult, renderApp } from '@/test/render';
import { BusinessList } from './BusinessList';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const render = (values: Record<string, unknown> = {}) =>
  renderApp(<BusinessList />, ({ get }) =>
    answer(get, { ...answers({ ...business, status: 'PUBLISHED' }, other), ...values }),
  );

describe('BusinessList', () => {
  it('sends a visitor to login and back', async () => {
    clearTokens();
    render();
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith({
        pathname: '/login',
        query: { redirect: window.location.pathname },
      }),
    );
  });

  it('shows each business with its type, category and status', async () => {
    render();
    const link = await screen.findByRole('link', { name: /Nails by Anna/ });
    expect(link).toHaveAttribute('href', `/businesses/${business.id}`);
    await waitFor(() => expect(link).toHaveTextContent('Salon · Nail services · Published'));
    expect(screen.getByRole('link', { name: /Second salon/ })).toHaveTextContent('Not published');
    expect(screen.getByRole('link', { name: 'Create another business' })).toHaveAttribute(
      'href',
      '/businesses/new',
    );
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
  });

  it('shows the type a business was changed to', async () => {
    render(answers({ ...business, type: 'MASTER' }));
    expect(await screen.findByRole('link', { name: /Nails by Anna/ })).toHaveTextContent(
      'Solo master',
    );
  });

  it('offers to create the first business', async () => {
    render({ '/businesses/mine': listOf() });
    expect(await screen.findByText(/You have no businesses yet/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Create the first business' })).toBeVisible();
  });

  it('loads the next page', async () => {
    const { api } = render({ '/businesses/mine': { ...listOf(business), total: 21 } });
    await screen.findByText('Nails by Anna');
    answer(api.get, { '/businesses/mine': { ...listOf(other), total: 21, page: 2 } });
    await press('Show more');
    expect(await screen.findByText('Second salon')).toBeVisible();
    expect(screen.getByText('Nails by Anna')).toBeVisible();
    expect(api.get).toHaveBeenLastCalledWith('/businesses/mine', { params: { page: 2 } });
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
  });

  it('keeps the loaded page when the next one fails', async () => {
    const { api } = render({ '/businesses/mine': { ...listOf(business), total: 21 } });
    await screen.findByText('Nails by Anna');
    answer(api.get, { '/businesses/mine': new ApiError('Network Error') });
    await press('Show more');
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the data');
    expect(screen.getByText('Nails by Anna')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Show more' })).toBeEnabled();
  });

  it('offers to try again when loading fails', async () => {
    const offline = new ApiError('Network Error');
    const { api } = render({ '/businesses/mine': offline, '/catalog': offline });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the data');
    answer(api.get, answers());
    await press('Try again');
    expect(await screen.findByText('Nails by Anna')).toBeVisible();
    expect(await screen.findByText(/Nail services/)).toBeVisible();
  });
});
