import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storeTokens } from '@/lib/api';
import { authResult, renderApp } from '@/test/render';
import { MyFavorites } from './MyFavorites';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => storeTokens(authResult.tokens));

const page = (items: object[]) => ({ items, total: items.length, page: 1, page_size: 20 });

describe('MyFavorites', () => {
  it('shows the saved businesses as links to their pages', async () => {
    const business = {
      id: 'a',
      slug: 'rosso',
      name: 'Rosso Nails',
      type: 'SALON',
      currency: 'UAH',
      reviews_count: 0,
      rating_avg: 0,
      address: 'Khreshchatyk 1',
      category: { slug: 'nails', name: { en: 'Nails', ua: 'Нігті' } },
      city: { slug: 'kyiv', name: { en: 'Kyiv', ua: 'Київ' }, region: null },
      image: null,
      procedures: [],
    };
    renderApp(<MyFavorites />, ({ get }) => get.mockResolvedValue(page([business])));
    expect(await screen.findByRole('link', { name: 'Rosso Nails' })).toHaveAttribute(
      'href',
      '/business/rosso',
    );
  });

  it('leads to the search while nothing is saved', async () => {
    renderApp(<MyFavorites />, ({ get }) => get.mockResolvedValue(page([])));
    expect(await screen.findByText('You have not saved any business yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Find a salon' })).toHaveAttribute('href', '/salons');
  });
});
