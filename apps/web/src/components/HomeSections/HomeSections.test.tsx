import { screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { card, cards, categories, kyiv, lviv } from '@/test/market';
import { appTree, renderApp } from '@/test/render';
import { HomeSections, type HomeSectionsProps } from './HomeSections';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

const liked = card(20, { name: 'Liked', rating_avg: 4.8, reviews_count: 3 });
const full: HomeSectionsProps = {
  categories,
  newest: cards(2),
  popular: [liked, card(21, { name: 'Weak', rating_avg: 3.9, reviews_count: 4 }), card(22)],
  cities: [
    { ...kyiv, businesses_count: 5 },
    { ...lviv, businesses_count: 1 },
  ],
};
const headings = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);

describe('HomeSections', () => {
  it('shows all sections in their order', () => {
    renderApp(<HomeSections {...full} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Find a beauty salon');
    expect(headings()).toEqual([
      'Categories',
      'New on SalonHub',
      'Popular',
      'Do you own a salon or work for yourself?',
      'About SalonHub',
      'Cities',
    ]);
  });

  it('links to the categories, businesses, cities and the form for owners', () => {
    renderApp(<HomeSections {...full} />);
    const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href');
    expect(href('Nails')).toBe('/salons/nails');
    expect(href('Salon 1')).toBe('/business/salon-1');
    expect(href('Lviv')).toBe('/lviv/salons');
    expect(href('Add a business')).toBe('/businesses/new');
  });

  it('calls popular only businesses with good reviews', () => {
    renderApp(<HomeSections {...full} />);
    const popular = within(screen.getByRole('region', { name: 'Popular' }));
    expect(popular.getAllByRole('article')).toHaveLength(1);
    expect(popular.getByRole('link', { name: 'Liked' })).toBeVisible();
  });

  it('leaves out "Popular" while there are no reviews', () => {
    renderApp(<HomeSections {...full} popular={cards(2)} />);
    expect(headings()).toContain('New on SalonHub');
    expect(headings()).not.toContain('Popular');
  });

  it('leaves out what needs businesses while there are none', () => {
    renderApp(<HomeSections categories={categories} newest={[]} popular={[]} cities={[]} />);
    expect(headings()).toEqual([
      'Categories',
      'Do you own a salon or work for yourself?',
      'About SalonHub',
    ]);
    expect(screen.getByRole('search')).toBeVisible();
  });

  it('shows at most 60 cities', () => {
    const cities = Array.from({ length: 70 }, (_, i) => ({
      slug: `city-${i}`,
      name: { en: `City ${i}`, ua: `Місто ${i}` },
      region: null,
      businesses_count: 1,
    }));
    renderApp(<HomeSections {...full} cities={cities} />);
    expect(screen.getAllByRole('link', { name: /^City/ })).toHaveLength(60);
  });

  it('is complete without scripts, in the language of the page', () => {
    const page = document.createElement('div');
    page.innerHTML = renderToString(appTree(<HomeSections {...full} />, 'ua'));
    for (const text of ['Знайдіть салон краси', 'Nails', 'Salon 1', 'Liked', 'Київ', 'Салон']) {
      expect(page).toHaveTextContent(text);
    }
  });
});
