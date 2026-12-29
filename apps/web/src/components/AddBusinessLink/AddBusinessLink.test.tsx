import { act, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { clearTokens, storeTokens } from '@/lib/api';
import { authResult, renderApp } from '@/test/render';
import { AddBusinessLink } from './AddBusinessLink';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

describe('AddBusinessLink', () => {
  it('leads a visitor to the page for businesses and a user to the form', () => {
    clearTokens();
    renderApp(<AddBusinessLink>Add</AddBusinessLink>);
    expect(screen.getByRole('link', { name: 'Add' })).toHaveAttribute('href', '/for-business');
    act(() => storeTokens(authResult.tokens));
    expect(screen.getByRole('link', { name: 'Add' })).toHaveAttribute('href', '/businesses/new');
  });
});
