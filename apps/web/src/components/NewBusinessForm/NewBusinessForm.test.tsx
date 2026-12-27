import { ApiError } from '@salonhub/shared/api';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storeTokens } from '@/lib/api';
import { router } from '@/test/navigation';
import { answer, answers, business, category_id } from '@/test/business';
import { authResult, renderApp } from '@/test/render';
import { findToast, toasts } from '@/test/toasts';
import { NewBusinessForm } from './NewBusinessForm';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const open = async () => {
  const app = renderApp(<NewBusinessForm />, ({ get }) => answer(get, answers()));
  await screen.findByRole('radio', { name: 'Nail services' });
  return app;
};
const name = () => screen.getByLabelText('Business name');
const slug = () => screen.getByLabelText('Web address');

describe('NewBusinessForm', () => {
  it('says that SalonHub checks the business before clients see it', async () => {
    await open();
    expect(screen.getByRole('note')).toHaveTextContent('checks each new business before clients');
  });

  it('creates a business and opens its home page', async () => {
    const { api } = await open();
    api.post.mockResolvedValue(business);
    await userEvent.click(screen.getByRole('radio', { name: 'Solo master' }));
    await userEvent.type(name(), 'Салон Краси Анна');
    expect(slug()).toHaveValue('salon-krasy-anna');
    await userEvent.click(screen.getByRole('radio', { name: 'Nail services' }));
    await press('Create');
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith({
        pathname: '/businesses/[business_id]',
        params: { business_id: business.id },
      }),
    );
    expect(api.post).toHaveBeenCalledWith(
      '/businesses',
      expect.objectContaining({
        type: 'MASTER',
        name: 'Салон Краси Анна',
        slug: 'salon-krasy-anna',
        category_id,
      }),
    );
  });

  it('keeps an address the user has edited', async () => {
    await open();
    await userEvent.type(name(), 'Anna');
    await userEvent.type(slug(), '-kyiv');
    await userEvent.type(name(), ' Nails');
    expect(slug()).toHaveValue('anna-kyiv');
  });

  it('shows a taken address at its field and keeps the values', async () => {
    const { api } = await open();
    api.post.mockRejectedValue(new ApiError('x', { status: 409, code: 'SLUG_TAKEN' }));
    await userEvent.type(name(), 'Anna');
    await userEvent.click(screen.getByRole('radio', { name: 'Hair' }));
    await press('Create');
    expect(await screen.findByRole('alert')).toHaveTextContent('already taken');
    expect(slug()).toBeInvalid();
    expect(slug()).toHaveFocus();
    expect(name()).toHaveValue('Anna');
    expect(screen.getByRole('radio', { name: 'Hair' })).toBeChecked();
    expect(router.replace).not.toHaveBeenCalled();
    expect(toasts('error')).toEqual([]);
  });

  it('asks for a category and sends nothing', async () => {
    const { api } = await open();
    await userEvent.type(name(), 'Anna');
    await press('Create');
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a category');
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Nail services' })).toHaveFocus());
    expect(screen.getByRole('radiogroup', { name: 'Main category' })).toBeInvalid();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('explains other failures', async () => {
    const { api } = await open();
    api.post.mockRejectedValue(new ApiError('x', { status: 422, code: 'CATEGORY_NOT_AVAILABLE' }));
    await userEvent.type(name(), 'Anna');
    await userEvent.click(screen.getByRole('radio', { name: 'Hair' }));
    await press('Create');
    expect(await findToast('error')).toHaveTextContent('no longer available');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('offers to load the categories again', async () => {
    const { api } = renderApp(<NewBusinessForm />, ({ get }) =>
      answer(get, { '/catalog': new ApiError('Network Error') }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the categories');
    answer(api.get, answers());
    await press('Try again');
    expect(await screen.findByRole('radio', { name: 'Hair' })).toBeVisible();
  });
});
