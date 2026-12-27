import { ApiError } from '@salonhub/shared/api';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTokens, refreshTokenStore, storeTokens, tokenStore } from '@/lib/api';
import { router } from '@/test/navigation';
import { authResult, renderApp, user } from '@/test/render';
import { findToast } from '@/test/toasts';
import { Profile } from './Profile';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

const open = async () => {
  const app = renderApp(<Profile />);
  await screen.findByLabelText('First name');
  return app;
};
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const signedOutToHome = () =>
  waitFor(() => {
    expect([tokenStore.get(), refreshTokenStore.get()]).toEqual([null, null]);
    expect(router.replace).toHaveBeenCalledExactlyOnceWith('/');
  });

describe('Profile', () => {
  it('sends a visitor to login and back', async () => {
    clearTokens();
    const { api } = renderApp(<Profile />);
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith({
        pathname: '/login',
        query: { redirect: window.location.pathname },
      }),
    );
    expect(api.get).not.toHaveBeenCalled();
  });

  it('shows the profile with read-only contacts', async () => {
    await open();
    expect(screen.getByLabelText('First name')).toHaveValue('Anna');
    expect(screen.getByLabelText('Birthday (optional)')).toHaveValue('04/05/1990');
    expect(screen.getByLabelText('Email')).toHaveValue('anna@example.com');
    expect(screen.getByLabelText('Email')).toBeDisabled();
    expect(screen.getByLabelText('Phone')).toBeDisabled();
    expect(screen.getByText('Changing the email and phone is not available yet')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Language' })).toHaveTextContent('English');
  });

  it('keeps what was typed while saving', async () => {
    const { api } = await open();
    let finish: (saved: typeof user) => void = () => {};
    api.patch.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await press('Save');
    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    await userEvent.type(screen.getByLabelText('First name'), 'Maria');
    await act(async () => finish(user));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled());
    expect(screen.getByLabelText('First name')).toHaveValue('AnnaMaria');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('saves changes and confirms them', async () => {
    const { api } = await open();
    api.patch.mockResolvedValue({ ...user, first_name: 'Olha', birthday: null });
    await userEvent.clear(screen.getByLabelText('First name'));
    await userEvent.type(screen.getByLabelText('First name'), 'Olha');
    await userEvent.clear(screen.getByLabelText('Birthday (optional)'));
    await press('Save');
    expect(await findToast('success')).toHaveTextContent('Changes saved');
    expect(api.patch).toHaveBeenCalledWith('/users/me', {
      first_name: 'Olha',
      last_name: 'Koval',
      birthday: null,
      news_subscribed: false,
      locale: 'en',
    });
  });

  it('keeps the entered values when saving fails', async () => {
    const { api } = await open();
    api.patch.mockRejectedValue(new ApiError('Network Error'));
    await userEvent.type(screen.getByLabelText('First name'), 'X');
    await press('Save');
    expect(await findToast('error')).toHaveTextContent('Something went wrong');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByLabelText('First name')).toHaveValue('AnnaX');
  });

  it('logs out, also when the server cannot be reached', async () => {
    const { api } = await open();
    api.post.mockRejectedValue(new ApiError('Network Error'));
    await press('Log out');
    await signedOutToHome();
    expect(api.post).toHaveBeenCalledWith('/auth/logout');
    expect(await findToast('error')).toHaveTextContent('Something went wrong');
  });

  it('deletes the account only after confirmation', async () => {
    const { api } = await open();
    api.delete.mockResolvedValue('');
    await press('Delete account');
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('This cannot be undone');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(api.delete).not.toHaveBeenCalled();
    await press('Delete account');
    await press('Delete');
    await signedOutToHome();
    expect(api.delete).toHaveBeenCalledWith('/users/me');
    expect(await findToast('success')).toHaveTextContent('Your account is deleted');
  });

  it('explains why a business owner cannot delete the account', async () => {
    const { api } = await open();
    api.delete.mockRejectedValue(new ApiError('x', { status: 409, code: 'USER_OWNS_BUSINESS' }));
    await press('Delete account');
    await press('Delete');
    expect(await findToast('error')).toHaveTextContent('You own a business');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(tokenStore.get()).toBe('access');
  });

  it('offers to load the profile again', async () => {
    renderApp(<Profile />, (api) => {
      api.get.mockRejectedValueOnce(new ApiError('Network Error'));
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the profile');
    await press('Try again');
    expect(await screen.findByLabelText('First name')).toHaveValue('Anna');
  });
});
