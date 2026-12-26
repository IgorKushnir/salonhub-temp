import { act, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { clearTokens, storeTokens } from '@/lib/api';
import { authResult, renderApp } from '@/test/render';
import { AccountLink } from './AccountLink';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

describe('AccountLink', () => {
  it('follows the session', () => {
    clearTokens();
    renderApp(<AccountLink />);
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
    act(() => storeTokens(authResult.tokens));
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/profile');
    expect(screen.getByRole('link', { name: 'My businesses' })).toHaveAttribute(
      'href',
      '/businesses',
    );
    act(() => clearTokens());
    expect(screen.getByRole('link', { name: 'Log in' })).toBeInTheDocument();
  });
});
