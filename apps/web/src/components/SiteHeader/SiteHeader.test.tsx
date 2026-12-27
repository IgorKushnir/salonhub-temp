import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { clearTokens } from '@/lib/api';
import { renderApp } from '@/test/render';
import { SiteHeader } from './SiteHeader';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));
vi.mock('next/navigation', () => ({
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
}));

describe('SiteHeader', () => {
  it('leads home and has the links of the account and the languages', () => {
    clearTokens();
    renderApp(<SiteHeader />);
    const header = within(screen.getByRole('banner'));
    expect(header.getByRole('link', { name: 'SalonHub' })).toHaveAttribute('href', '/');
    expect(header.getByRole('link', { name: 'Log in' })).toBeVisible();
    expect(header.getByRole('link', { name: 'Українська' })).toBeVisible();
  });
});
