import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cards, categories, kyivWithDistricts, pageOf } from '@/test/market';
import { router } from '@/test/navigation';
import { appTree, renderApp } from '@/test/render';
import { SearchResults, type SearchResultsProps } from './SearchResults';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));
vi.mock('next/navigation', () => import('@/test/search-params'));

const kyivPage: SearchResultsProps = {
  city: kyivWithDistricts,
  category: null,
  categories,
  list: pageOf(cards(24), 30),
};
const nails = categories[0]!;

const open = (
  query: string,
  props: Partial<SearchResultsProps> = {},
  found: unknown = pageOf([]),
) => {
  window.history.replaceState(null, '', `/${query}`);
  return renderApp(<SearchResults {...kyivPage} {...props} />, ({ get }) =>
    get.mockImplementation((url: string) =>
      url !== '/businesses'
        ? Promise.resolve([])
        : found instanceof Error
          ? Promise.reject(found)
          : Promise.resolve(found),
    ),
  );
};
const lists = (api: { get: { mock: { calls: unknown[][] } } }) =>
  api.get.mock.calls.filter(([url]) => url === '/businesses');
const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href');

describe('SearchResults', () => {
  beforeEach(() => router.push.mockClear());

  it('shows the list of the server without asking the API', () => {
    const { api } = open('');
    expect(screen.getByText('Found: 30')).toBeVisible();
    expect(screen.getAllByRole('article')).toHaveLength(24);
    expect(lists(api)).toEqual([]);
    expect(href('Next page')).toBe('/kyiv/salons?page=2');
  });

  it('has the cards in the HTML of the server', () => {
    window.history.replaceState(null, '', '/');
    const page = document.createElement('div');
    page.innerHTML = renderToString(appTree(<SearchResults {...kyivPage} />));
    expect(page).toHaveTextContent('Salon 24');
  });

  it('loads a filtered list in the browser', async () => {
    const { api } = open(
      '?q=gel&district=pecherskyi&sort=new',
      { category: nails },
      pageOf(cards(1, 50)),
    );
    expect(screen.getByText('Searching…')).toBeVisible();
    expect(await screen.findByRole('link', { name: 'Salon 50' })).toBeVisible();
    expect(lists(api)).toEqual([
      [
        '/businesses',
        {
          params: {
            city: 'kyiv',
            category: 'nails',
            q: 'gel',
            district: 'pecherskyi',
            sort: 'new',
            page_size: 24,
          },
        },
      ],
    ]);
    expect(screen.getByRole('searchbox', { name: 'Service or name' })).toHaveValue('gel');
    expect(screen.getByRole('button', { name: 'District' })).toHaveTextContent('Pecherskyi');
    expect(screen.getByRole('button', { name: 'Order' })).toHaveTextContent('New first');
  });

  it('shows the second page only', async () => {
    open('?page=2', {}, pageOf(cards(6, 25), 30, 2));
    expect(await screen.findByRole('link', { name: 'Salon 30' })).toBeVisible();
    expect(screen.getAllByRole('article')).toHaveLength(6);
    expect(screen.queryByRole('link', { name: 'Salon 1' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Page 2' })).toBeVisible();
    expect(href('Previous page')).toBe('/kyiv/salons');
  });

  it('has no page links for one page', () => {
    open('', { list: pageOf(cards(24)) });
    expect(screen.queryByRole('navigation', { name: 'Pages' })).not.toBeInTheDocument();
  });

  it('ignores values typed wrongly', () => {
    const { api } = open('?sort=cheap&page=-1');
    expect(screen.getAllByRole('article')).toHaveLength(24);
    expect(lists(api)).toEqual([]);
  });

  it('offers to try again after a failure, not an empty list', async () => {
    const { api } = open('?q=gel', {}, new Error('x'));
    const retry = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.queryByText('Nothing was found')).not.toBeInTheDocument();
    api.get.mockResolvedValue(pageOf(cards(1)));
    await userEvent.click(retry);
    expect(await screen.findByRole('link', { name: 'Salon 1' })).toBeVisible();
  });

  it('puts the order and the district into the address, from the first page', async () => {
    open('?q=gel&page=2', {}, pageOf(cards(6), 30, 2));
    await userEvent.click(screen.getByRole('button', { name: 'Order' }));
    await userEvent.click(screen.getByRole('option', { name: 'New first' }));
    expect(router.push).toHaveBeenLastCalledWith(
      { pathname: '/[city]/salons', params: { city: 'kyiv' }, query: { q: 'gel', sort: 'new' } },
      { scroll: false },
    );
    await userEvent.click(screen.getByRole('button', { name: 'District' }));
    await userEvent.click(screen.getByRole('option', { name: 'Pecherskyi' }));
    expect(router.push).toHaveBeenLastCalledWith(
      {
        pathname: '/[city]/salons',
        params: { city: 'kyiv' },
        query: { q: 'gel', district: 'pecherskyi' },
      },
      { scroll: false },
    );
  });

  it('follows the back button', async () => {
    open('?q=gel', {}, pageOf(cards(1, 50)));
    expect(await screen.findByRole('link', { name: 'Salon 50' })).toBeVisible();
    act(() => window.history.replaceState(null, '', '/'));
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(24));
    expect(screen.getByRole('searchbox', { name: 'Service or name' })).toHaveValue('');
  });

  it('shows no district filter without districts', () => {
    open('', { city: { ...kyivWithDistricts, districts: [] } });
    expect(screen.queryByRole('button', { name: 'District' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Order' })).toBeVisible();
  });

  it('keeps the city and the text for another category', async () => {
    open('?q=gel&page=2', { category: nails });
    const nav = within(screen.getByRole('navigation', { name: 'Categories' }));
    expect(nav.getByRole('link', { name: 'Massage' })).toHaveAttribute(
      'href',
      '/kyiv/salons/massage?q=gel',
    );
    expect(nav.getByRole('link', { name: 'All' })).toHaveAttribute('href', '/kyiv/salons?q=gel');
    await screen.findByText('Nothing was found');
  });

  describe('without results', () => {
    const all = { city: null, categories, list: pageOf([]) };

    it.each<[string, string, Partial<SearchResultsProps>, string, string]>([
      ['the text', '?q=gel', {}, 'Show all: Beauty salons and masters in Kyiv', '/kyiv/salons'],
      [
        'the text before the district',
        '?q=gel&district=pecherskyi',
        { category: nails },
        'Show all: Nails in Kyiv',
        '/kyiv/salons/nails?district=pecherskyi',
      ],
      [
        'an unknown district',
        '?district=unknown',
        { category: nails },
        'Search in all districts',
        '/kyiv/salons/nails',
      ],
      [
        'the category',
        '',
        { ...all, category: nails },
        'Show all: Beauty salons and masters in Ukraine',
        '/salons',
      ],
      [
        'the text of the whole country',
        '?q=gel',
        { ...all, category: nails },
        'Show all: Nails in Ukraine',
        '/salons/nails',
      ],
    ])('offers to remove %s', async (_, query, props, name, address) => {
      open(query, props);
      expect(await screen.findByText('Nothing was found')).toBeVisible();
      expect(href(name)).toBe(address);
    });

    it('invites owners while nothing is published at all', () => {
      open('', { ...all, category: null });
      expect(screen.getByText(/There are no businesses on SalonHub yet/)).toBeVisible();
      expect(href('Add a business')).toBe('/businesses/new');
    });

    it('leads from after the last page to the first', async () => {
      open('?q=gel&page=9', {}, pageOf([], 30, 9));
      expect(await screen.findByText('There is nothing on this page')).toBeVisible();
      expect(href('To the first page')).toBe('/kyiv/salons?q=gel');
    });
  });
});
