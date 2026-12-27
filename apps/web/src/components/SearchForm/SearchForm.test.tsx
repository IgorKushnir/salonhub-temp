import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { kyiv, kyivWithDistricts, lviv, uuid } from '@/test/market';
import { router } from '@/test/navigation';
import { renderApp } from '@/test/render';
import { SearchForm, type SearchFormProps } from './SearchForm';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

const cities = [kyivWithDistricts, { ...kyivWithDistricts, ...lviv, id: uuid(3), districts: [] }];
interface Params {
  params: { search: string };
}
const open = (props: SearchFormProps = {}, inCity: () => Promise<string[]> = async () => []) =>
  renderApp(<SearchForm {...props} />, ({ get }) =>
    get.mockImplementation((url: string, options: Params) =>
      url === '/cities'
        ? Promise.resolve(
            cities.filter(({ name }) =>
              name.en.toLowerCase().startsWith(options.params.search.toLowerCase()),
            ),
          )
        : inCity(),
    ),
  );
const text = () => screen.getByRole('searchbox', { name: 'Service or name' });
const city = () => screen.getByRole('button', { name: /^City/ });
const submit = () => userEvent.click(screen.getByRole('button', { name: 'Search' }));
const choose = async (name: RegExp) => {
  await userEvent.click(city());
  await userEvent.click(await screen.findByRole('option', { name }));
};

describe('SearchForm', () => {
  beforeEach(() => router.push.mockClear());
  const expectOpened = (href: unknown) =>
    waitFor(() => expect(router.push).toHaveBeenCalledExactlyOnceWith(href));

  it('searches for a text in a city', async () => {
    open();
    await userEvent.type(text(), 'manicure');
    await choose(/Kyiv/);
    expect(city()).toHaveAccessibleName('City: Kyiv');
    await submit();
    await expectOpened({
      pathname: '/[city]/salons',
      params: { city: 'kyiv' },
      query: { q: 'manicure' },
    });
  });

  it('opens a city without a text', async () => {
    open();
    await choose(/Lviv/);
    await submit();
    await expectOpened({ pathname: '/[city]/salons', params: { city: 'lviv' } });
  });

  it('opens all of Ukraine when nothing is entered', async () => {
    open();
    await submit();
    await expectOpened({ pathname: '/salons' });
  });

  it('starts with Enter in the text', async () => {
    open();
    await userEvent.type(text(), 'nails{Enter}');
    await expectOpened({ pathname: '/salons', query: { q: 'nails' } });
  });

  it('explains a text that is too short', async () => {
    open();
    await userEvent.type(text(), 'n{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent('from 2 to 100');
    expect(router.push).not.toHaveBeenCalled();
  });

  it('offers only cities with businesses', async () => {
    const { api } = open();
    await userEvent.click(city());
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search by name' }), 'Sumy');
    expect(await screen.findByText('There are no businesses there yet')).toBeVisible();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    expect(api.get).toHaveBeenLastCalledWith('/cities', {
      params: { search: 'Sumy', with_businesses: true },
    });
  });

  describe('on a page of results', () => {
    const search = { q: 'gel', city: 'kyiv', category: 'nails', district: 'pecherskyi' };

    it('starts with the current values and keeps the rest for a new text', async () => {
      open({ search: { ...search, sort: 'new', page: 3 }, city: kyiv });
      expect(text()).toHaveValue('gel');
      expect(city()).toHaveAccessibleName('City: Kyiv');
      await userEvent.clear(text());
      await userEvent.type(text(), 'art{Enter}');
      await expectOpened({
        pathname: '/[city]/salons/[category]',
        params: { city: 'kyiv', category: 'nails' },
        query: { q: 'art', district: 'pecherskyi', sort: 'new' },
      });
    });

    it('keeps the category in a city that has it, but not the district', async () => {
      const { api } = open({ search, city: kyiv }, async () => ['nails']);
      await choose(/Lviv/);
      await submit();
      await expectOpened({
        pathname: '/[city]/salons/[category]',
        params: { city: 'lviv', category: 'nails' },
        query: { q: 'gel' },
      });
      expect(api.get).toHaveBeenCalledWith('/catalog/with-businesses', {
        params: { city: 'lviv' },
      });
    });

    it.each([
      ['does not have it', async () => ['massage']],
      ['cannot be asked', () => Promise.reject(new Error('x'))],
    ])('leaves the category when the new city %s', async (_, inCity) => {
      open({ search, city: kyiv }, inCity);
      await choose(/Lviv/);
      await submit();
      await expectOpened({
        pathname: '/[city]/salons',
        params: { city: 'lviv' },
        query: { q: 'gel' },
      });
    });

    it('shows the category for all of Ukraine without a city', async () => {
      open({ search, city: kyiv });
      await choose(/All of Ukraine/);
      await submit();
      await expectOpened({
        pathname: '/salons/[category]',
        params: { category: 'nails' },
        query: { q: 'gel' },
      });
    });
  });
});
