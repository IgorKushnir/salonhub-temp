import { act, cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { clearTokens, storeTokens } from '@/lib/api';
import { authResult, renderApp, user } from '@/test/render';
import { router } from '@/test/navigation';
import { AccountMenu } from './AccountMenu';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

const openMenu = () => userEvent.click(screen.getByRole('button', { name: 'Account' }));

describe('AccountMenu', () => {
  it('follows the session', async () => {
    clearTokens();
    renderApp(<AccountMenu />);
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
    act(() => storeTokens(authResult.tokens));
    await openMenu();
    expect(screen.getByRole('menuitem', { name: 'Profile' })).toHaveAttribute('href', '/profile');
    expect(screen.getByRole('menuitem', { name: 'My visits' })).toHaveAttribute('href', '/visits');
    expect(screen.getByRole('menuitem', { name: 'My businesses' })).toHaveAttribute(
      'href',
      '/businesses',
    );
    expect(screen.getByRole('menuitem', { name: 'Favorites' })).toHaveAttribute(
      'href',
      '/favorites',
    );
    expect(screen.getByRole('menuitem', { name: 'My reviews' })).toHaveAttribute(
      'href',
      '/reviews',
    );
    act(() => clearTokens());
    expect(screen.getByRole('link', { name: 'Log in' })).toBeInTheDocument();
  });

  it('leads only an admin to the admin panel', async () => {
    storeTokens(authResult.tokens);
    renderApp(<AccountMenu />, ({ get }) => get.mockResolvedValue({ ...user, is_admin: true }));
    await openMenu();
    expect(await screen.findByRole('menuitem', { name: 'Admin panel' })).toHaveAttribute(
      'href',
      '/admin',
    );
    cleanup();
    const { api } = renderApp(<AccountMenu />);
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/users/me'));
    await openMenu();
    expect(screen.queryByRole('menuitem', { name: 'Admin panel' })).not.toBeInTheDocument();
  });

  it('signs out and opens the home page', async () => {
    storeTokens(authResult.tokens);
    const { api } = renderApp(<AccountMenu />, ({ post }) => post.mockResolvedValue(undefined));
    await openMenu();
    expect(screen.getByRole('menuitem', { name: 'Log out' })).toHaveClass('text-danger');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Log out' }));
    expect(api.post).toHaveBeenCalledWith('/auth/logout');
    expect(await screen.findByRole('link', { name: 'Log in' })).toBeInTheDocument();
    expect(router.replace).toHaveBeenCalledWith('/');
  });

  it('asks nothing for a visitor', () => {
    clearTokens();
    const { api } = renderApp(<AccountMenu />);
    expect(api.get).not.toHaveBeenCalled();
  });
});
