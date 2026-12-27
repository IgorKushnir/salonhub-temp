import { ApiError } from '@salonhub/shared/api';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTokens, tokenStore } from '@/lib/api';
import { providers } from '@/lib/providers';
import { authResult, renderApp } from '@/test/render';
import { findToast, toasts } from '@/test/toasts';
import { ProviderSignIn } from './ProviderSignIn';

// The real buttons load scripts of Google and Apple; they have their own tests.
vi.mock('@salonhub/shared/components', async (original) => ({
  ...(await original<object>()),
  GoogleSignInButton: (props: { onToken: (token: string) => void; onError: () => void }) => (
    <>
      <button onClick={() => props.onToken('google-token')}>Google</button>
      <button onClick={props.onError}>Google fails</button>
    </>
  ),
  AppleSignInButton: (props: {
    onToken: (token: string, name: object) => void;
    onError: () => void;
  }) => (
    <>
      <button onClick={() => props.onToken('apple-token', { first_name: 'Ira' })}>Apple</button>
      <button onClick={props.onError}>Apple fails</button>
    </>
  ),
}));

beforeEach(() => {
  clearTokens();
  providers.google = 'google-client';
  providers.apple = { clientId: 'apple-client', redirectUri: 'https://example.com' };
});

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));

describe('ProviderSignIn', () => {
  it('signs in with Google, and with Apple including the name', async () => {
    const { api } = renderApp(<ProviderSignIn />);
    api.post.mockResolvedValue(authResult);
    await press('Google');
    await waitFor(() => expect(tokenStore.get()).toBe('access'));
    expect(api.post).toHaveBeenLastCalledWith('/auth/provider', {
      provider: 'GOOGLE',
      id_token: 'google-token',
      locale: 'en',
    });
    await press('Apple');
    expect(api.post).toHaveBeenLastCalledWith('/auth/provider', {
      provider: 'APPLE',
      id_token: 'apple-token',
      locale: 'en',
      first_name: 'Ira',
    });
    expect([...toasts('success'), ...toasts('error')]).toEqual([]);
  });

  it('shows only configured providers', () => {
    providers.apple = null;
    renderApp(<ProviderSignIn />);
    expect(screen.getByRole('button', { name: 'Google' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Apple' })).not.toBeInTheDocument();
  });

  it('asks for the password of an existing account and repeats the request with it', async () => {
    const { api } = renderApp(<ProviderSignIn />);
    const fail = (status: number, code: string) => new ApiError('x', { status, code });
    api.post.mockRejectedValueOnce(fail(409, 'ACCOUNT_LINK_REQUIRED'));
    await press('Google');
    expect(await screen.findByRole('dialog')).toHaveTextContent(
      'This email already has an account',
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    // The question for the password is not an error.
    expect(toasts('error')).toEqual([]);

    await press('Connect and log in');
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledOnce();

    api.post.mockRejectedValueOnce(fail(401, 'INVALID_CREDENTIALS'));
    await userEvent.type(screen.getByLabelText('Password'), 'password1');
    await press('Connect and log in');
    expect(await findToast('error')).toHaveTextContent('The email or the password is wrong');
    expect(tokenStore.get()).toBeNull();

    api.post.mockResolvedValueOnce(authResult);
    await press('Connect and log in');
    await waitFor(() => expect(tokenStore.get()).toBe('access'));
    expect(api.post).toHaveBeenLastCalledWith('/auth/provider', {
      provider: 'GOOGLE',
      id_token: 'google-token',
      locale: 'en',
      password: 'password1',
    });
  });

  // The Google button reports only that its script did not load, which nobody has asked for.
  it('says in the page that the Google button could not be loaded', async () => {
    renderApp(<ProviderSignIn />);
    await press('Google fails');
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    expect(toasts('error')).toEqual([]);
  });

  it('tells in a toast that signing in with Apple has failed', async () => {
    const { api } = renderApp(<ProviderSignIn />);
    await press('Apple fails');
    expect(await findToast('error')).toHaveTextContent('Something went wrong');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('explains other failures', async () => {
    const { api } = renderApp(<ProviderSignIn />);
    api.post.mockRejectedValue(new ApiError('x', { status: 401, code: 'INVALID_PROVIDER_TOKEN' }));
    await press('Google');
    expect(await findToast('error')).toHaveTextContent('Signing in did not work');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
