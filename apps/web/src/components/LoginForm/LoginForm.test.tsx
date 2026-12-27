import { ApiError } from '@salonhub/shared/api';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTokens, refreshTokenStore, storeTokens, tokenStore } from '@/lib/api';
import * as redirects from '@/lib/redirect';
import { router } from '@/test/navigation';
import { authResult, renderApp } from '@/test/render';
import { findToast, toasts } from '@/test/toasts';
import { LoginForm } from './LoginForm';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));
const search = vi.hoisted(() => ({ value: '' }));
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(search.value) }));

const openAddress = vi.spyOn(redirects, 'openAddress').mockImplementation(() => {});

beforeEach(() => {
  vi.clearAllMocks();
  clearTokens();
  search.value = '';
});

const submit = async (email = 'Anna@example.com', password = 'password1') => {
  if (email) await userEvent.type(screen.getByLabelText('Email'), email);
  if (password) await userEvent.type(screen.getByLabelText('Password'), password);
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
};

describe('LoginForm', () => {
  it('signs in and opens the home page', async () => {
    const { api } = renderApp(<LoginForm />);
    api.post.mockResolvedValue(authResult);
    await submit();
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect(api.post).toHaveBeenCalledWith('/auth/login', {
      email: 'anna@example.com',
      password: 'password1',
    });
    expect([tokenStore.get(), refreshTokenStore.get()]).toEqual(['access', 'refresh']);
    // A sign-in is not announced.
    expect([...toasts('success'), ...toasts('error')]).toEqual([]);
  });

  it('returns to the page the person came from', async () => {
    search.value = 'redirect=%2Fua%2Fprofil';
    const { api } = renderApp(<LoginForm />);
    api.post.mockResolvedValue(authResult);
    expect(screen.getByRole('link', { name: 'Register' })).toHaveAttribute(
      'href',
      '/registration?redirect=%2Fua%2Fprofil',
    );
    await submit();
    await waitFor(() =>
      expect(openAddress).toHaveBeenCalledWith(`${window.location.origin}/ua/profil`),
    );
    expect(router.replace).not.toHaveBeenCalled();
  });

  it.each(['https://evil.example', '//evil.example'])('ignores the address %s', async (address) => {
    search.value = new URLSearchParams({ redirect: address }).toString();
    storeTokens(authResult.tokens); // already signed in
    renderApp(<LoginForm />);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect(openAddress).not.toHaveBeenCalled();
  });

  it('shows one error for wrong credentials and keeps the email', async () => {
    const { api } = renderApp(<LoginForm />);
    api.post.mockRejectedValue(new ApiError('x', { status: 401, code: 'INVALID_CREDENTIALS' }));
    await submit('anna@example.com');
    expect(await findToast('error')).toHaveTextContent(
      'The email or the password is wrong',
    );
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveValue('anna@example.com');
    expect(tokenStore.get()).toBeNull();
  });

  it('validates before sending', async () => {
    const { api } = renderApp(<LoginForm />);
    await submit('nope', '');
    expect(await screen.findByText('Enter a valid email')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('offers login by phone, and no provider that is not configured', () => {
    renderApp(<LoginForm />);
    expect(screen.getByRole('link', { name: 'Log in by phone number' })).toHaveAttribute(
      'href',
      '/login/phone',
    );
    expect(screen.queryByText('Or continue with')).not.toBeInTheDocument();
  });
});
