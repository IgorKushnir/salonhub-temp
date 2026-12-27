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
    await waitFor(() => expect(link).toHaveTextContent('Salon · Nail services · Approved'));
    expect(screen.getByRole('link', { name: /Second salon/ })).toHaveTextContent('Draft');
    expect(screen.getByRole('link', { name: 'Create another business' })).toHaveAttribute(
      'href',
      '/businesses/new',
    );
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
  });

  it('has a text of its own for every status', async () => {
    const texts = {
      DRAFT: 'Draft',
      PENDING_REVIEW: 'Waiting for approval',
      PUBLISHED: 'Approved',
      REJECTED: 'Rejected',
      HIDDEN: 'Hidden',
    } as const;
    const statuses = Object.keys(texts) as (keyof typeof texts)[];
    const items = statuses.map((status) => ({ ...business, id: status, name: status, status }));
    render({ '/businesses/mine': listOf(...items) });
    for (const status of statuses) {
      const link = await screen.findByRole('link', { name: new RegExp(`^${status}`) });
      expect(link).toHaveTextContent(texts[status]);
    }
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

  it('shows the businesses where the user works, with the role', async () => {
    const { id, name, type, category_id, status } = other;
    render({
      '/businesses/mine': listOf(),
      '/businesses/working': [{ id, name, type, category_id, status, role: 'MANAGER' }],
    });
    expect(await screen.findByRole('heading', { name: 'Where I work' })).toBeVisible();
    const link = screen.getByRole('link', { name: /Second salon/ });
    expect(link).toHaveTextContent('Manager · Salon');
    expect(link).toHaveAttribute('href', `/businesses/${id}`);
    expect(await screen.findByRole('link', { name: 'Create the first business' })).toBeVisible();
  });

  it('has no such section otherwise', async () => {
    const { api } = render();
    await screen.findByRole('link', { name: /Nails by Anna/ });
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/businesses/working'));
    expect(screen.queryByText('Where I work')).not.toBeInTheDocument();
  });

  it('offers to load them again', async () => {
    const { api } = render({ '/businesses/working': new ApiError('Network Error') });
    expect(await screen.findByRole('alert')).toHaveTextContent('where you work');
    expect(await screen.findByRole('link', { name: /Nails by Anna/ })).toBeVisible();
    answer(api.get, answers());
    await press('Try again');
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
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
