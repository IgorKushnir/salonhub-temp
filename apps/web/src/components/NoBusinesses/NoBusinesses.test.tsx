import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CategoriesProvider } from '@/components/CategoriesProvider';
import { categories } from '@/test/market';
import { renderApp } from '@/test/render';
import { NoBusinesses } from './NoBusinesses';

const params = vi.hoisted(() => ({ value: {} as Record<string, string> }));
vi.mock('@/i18n/navigation', () => import('@/test/navigation'));
vi.mock('next/navigation', () => ({ useParams: () => params.value }));

const open = (value: Record<string, string>) => {
  params.value = value;
  renderApp(
    <CategoriesProvider categories={categories}>
      <NoBusinesses />
    </CategoriesProvider>,
  );
  return screen.getAllByRole('link').map((link) => link.getAttribute('href'));
};

describe('NoBusinesses', () => {
  it('links to the category in all of Ukraine, to all businesses and to adding one', () => {
    expect(open({ city: 'lviv', category: 'massage' })).toEqual([
      '/salons/massage',
      '/salons',
      '/businesses/new',
    ]);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('no businesses here yet');
    expect(screen.getByRole('link', { name: 'Massage in Ukraine' })).toBeVisible();
  });

  it.each<Record<string, string>>([{ city: 'lviv' }, { category: 'unknown' }])(
    'links only to pages that exist: %o',
    (value) => {
      expect(open(value)).toEqual(['/salons', '/businesses/new']);
    },
  );
});
