import { ApiError } from '@salonhub/shared/api';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTokens, tokenStore } from '@/lib/api';
import { providers } from '@/lib/providers';
import { authResult, renderApp } from '@/test/render';
import { ProviderSignIn } from './ProviderSignIn';

// The real buttons load scripts of Google and Apple; they have their own tests.
vi.mock('@salonhub/shared/components', async (original) => ({
  ...(await original<object>()),
  GoogleSignInButton: ({ onToken }: { onToken: (token: string) => void }) => (
    <button onClick={() => onToken('google-token')}>Google</button>
  ),
  AppleSignInButton: ({ onToken }: { onToken: (token: string, name: object) => void }) => (
    <button onClick={() => onToken('apple-token', { first_name: 'Ira' })}>Apple</button>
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

    await press('Connect and log in');
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledOnce();

    api.post.mockRejectedValueOnce(fail(401, 'INVALID_CREDENTIALS'));
    await userEvent.type(screen.getByLabelText('Password'), 'password1');
    await press('Connect and log in');
    expect(await screen.findByText('The email or the password is wrong')).toBeInTheDocument();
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

  it('explains other failures', async () => {
    const { api } = renderApp(<ProviderSignIn />);
    api.post.mockRejectedValue(new ApiError('x', { status: 401, code: 'INVALID_PROVIDER_TOKEN' }));
    await press('Google');
    expect(await screen.findByRole('alert')).toHaveTextContent('Signing in did not work');
  });
});
