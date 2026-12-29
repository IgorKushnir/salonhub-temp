import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storeTokens } from '@/lib/api';
import { authResult, renderApp } from '@/test/render';
import { MyReviews } from './MyReviews';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => storeTokens(authResult.tokens));

const page = (items: object[]) => ({ items, total: items.length, page: 1, page_size: 20 });
const review = {
  id: 'a',
  rating: 4,
  text: 'Good work',
  reply_text: 'Thank you',
  replied_at: '2026-01-03T10:00:00.000Z',
  created_at: '2026-01-02T10:00:00.000Z',
  status: 'HIDDEN',
  visit_starts_at: '2026-01-01T10:00:00.000Z',
  employee: { first_name: 'Olena', last_name: 'Koval' },
  procedure: { name: 'Manicure' },
  business: { name: 'Rosso Nails', timezone: 'Europe/Kyiv', slug: null },
};

describe('MyReviews', () => {
  it('shows a review with its reply, and that it is not published', async () => {
    renderApp(<MyReviews />, ({ get }) => get.mockResolvedValue(page([review])));
    expect(await screen.findByRole('heading', { name: 'Rosso Nails' })).toBeInTheDocument();
    expect(screen.getByText('Good work')).toBeInTheDocument();
    expect(screen.getByText('Thank you')).toBeInTheDocument();
    expect(screen.getByText(/not published/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Rosso Nails' })).not.toBeInTheDocument();
  });

  it('leads to the visits while there are no reviews', async () => {
    renderApp(<MyReviews />, ({ get }) => get.mockResolvedValue(page([])));
    expect(await screen.findByRole('link', { name: 'My visits' })).toHaveAttribute(
      'href',
      '/visits',
    );
  });
});
