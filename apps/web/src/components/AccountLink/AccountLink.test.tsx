import { act, cleanup, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { clearTokens, storeTokens } from '@/lib/api';
import { authResult, renderApp, user } from '@/test/render';
import { AccountLink } from './AccountLink';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

describe('AccountLink', () => {
  it('follows the session', () => {
    clearTokens();
    renderApp(<AccountLink />);
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
    act(() => storeTokens(authResult.tokens));
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/profile');
    expect(screen.getByRole('link', { name: 'My visits' })).toHaveAttribute('href', '/visits');
    expect(screen.getByRole('link', { name: 'My businesses' })).toHaveAttribute(
      'href',
      '/businesses',
    );
    act(() => clearTokens());
    expect(screen.getByRole('link', { name: 'Log in' })).toBeInTheDocument();
  });

  it('leads only an admin to the admin panel', async () => {
    storeTokens(authResult.tokens);
    renderApp(<AccountLink />, ({ get }) => get.mockResolvedValue({ ...user, is_admin: true }));
    expect(await screen.findByRole('link', { name: 'Admin panel' })).toHaveAttribute(
      'href',
      '/admin',
    );
    cleanup();
    const { api } = renderApp(<AccountLink />);
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/users/me'));
    expect(screen.queryByRole('link', { name: 'Admin panel' })).not.toBeInTheDocument();
  });

  it('asks nothing for a visitor', () => {
    clearTokens();
    const { api } = renderApp(<AccountLink />);
    expect(api.get).not.toHaveBeenCalled();
  });
});
