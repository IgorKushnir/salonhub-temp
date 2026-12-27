import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderApp } from '@/test/render';
import { BusinessNotFound } from './BusinessNotFound';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

describe('BusinessNotFound', () => {
  it.each([
    [undefined, 'This page was not found', 'Look for other businesses'],
    ['ua' as const, 'Цю сторінку не знайдено', 'Знайти інші бізнеси'],
  ])('offers to search for others: %s', (locale, title, link) => {
    renderApp(<BusinessNotFound />, undefined, locale);
    expect(screen.getByRole('heading', { name: title })).toBeVisible();
    expect(screen.getByRole('link', { name: link })).toHaveAttribute('href', '/salons');
  });

  it('explains that a service cannot be booked online', () => {
    renderApp(<BusinessNotFound is_booking />);
    expect(screen.getByText(/cannot be booked online/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Look for other businesses' })).toBeVisible();
  });
});
