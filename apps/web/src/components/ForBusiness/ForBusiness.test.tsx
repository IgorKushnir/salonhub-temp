import { act, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { clearTokens, storeTokens } from '@/lib/api';
import { authResult, renderApp } from '@/test/render';
import { ForBusiness } from './ForBusiness';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

const register = () => screen.getByRole('link', { name: 'Register a business' });

describe('ForBusiness', () => {
  it('presents the offer and the four steps', () => {
    clearTokens();
    renderApp(<ForBusiness />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Grow your beauty business',
    );
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(4);
  });

  it('sends a visitor to sign in and back to the form, a user straight to it', () => {
    clearTokens();
    renderApp(<ForBusiness />);
    expect(register()).toHaveAttribute('href', '/login?redirect=%2Fen%2Fbusinesses%2Fnew');
    act(() => storeTokens(authResult.tokens));
    expect(register()).toHaveAttribute('href', '/businesses/new');
  });
});
