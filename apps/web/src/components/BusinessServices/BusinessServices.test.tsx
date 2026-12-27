import type { PublicProcedure } from '@salonhub/shared';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cutGroup, hairNode, image, service, services } from '@/test/market';
import { renderApp } from '@/test/render';
import { BusinessServices } from './BusinessServices';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

const open = (procedures: PublicProcedure[], locale?: 'ua') =>
  renderApp(
    <BusinessServices slug="anna" procedures={procedures} currency="UAH" />,
    undefined,
    locale,
  );
const names = () =>
  screen.queryAllByText(/^(Service \d+|Cut|Гель)$/).filter((el) => !el.closest('[hidden]'));
const search = () => screen.getByRole('searchbox', { name: 'Search by name' });
const hair = { category: hairNode, group: cutGroup };

describe('BusinessServices', () => {
  beforeEach(() => vi.stubEnv('NEXT_PUBLIC_MEDIA_URL', 'https://media.example'));
  afterEach(() => vi.unstubAllEnvs());

  it('shows the duration and the price in the language of the page', () => {
    const procedure = service(1, { duration_min: 90, price: 85000, price_type: 'FROM' });
    open([procedure]);
    expect(screen.getByText('1 hour 30 min')).toBeVisible();
    expect(screen.getByText('from 850.00 UAH')).toBeVisible();
    cleanup();
    open([procedure], 'ua');
    expect(screen.getByText('1 год 30 хв')).toBeVisible();
    expect(screen.getByText('від 850.00 UAH')).toBeVisible();
  });

  it('puts services under their category and group', () => {
    open([service(1), service(2, { name: 'Cut', ...hair })]);
    expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual([
      'Services',
      'Nails',
      'Manicure',
      'Hair',
      'Haircuts',
    ]);
  });

  it('finds a service whatever the letter case, and hides headings without services', async () => {
    open([service(1), service(2, { name: 'Гель', ...hair })]);
    await userEvent.type(search(), ' гЕЛ');
    expect(names().map((el) => el.textContent)).toEqual(['Гель']);
    expect(screen.queryByRole('heading', { name: 'Nails' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Hair' })).toBeVisible();
  });

  it('filters by category only when there are several', async () => {
    open([service(1), service(2, { name: 'Cut', ...hair })]);
    await userEvent.click(screen.getByRole('button', { name: 'Category' }));
    await userEvent.click(screen.getByRole('option', { name: 'Hair' }));
    expect(names().map((el) => el.textContent)).toEqual(['Cut']);
  });

  it('has no filter for one category', () => {
    open(services(2));
    expect(screen.queryByRole('button', { name: 'Category' })).not.toBeInTheDocument();
  });

  it('shows ten, then the rest, and has all of them in the page', async () => {
    open(services(14));
    expect(names()).toHaveLength(10);
    expect(screen.getByText('Service 14')).not.toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Show more (4)' }));
    expect(names()).toHaveLength(14);
    expect(screen.queryByRole('button', { name: /Show more/ })).not.toBeInTheDocument();
  });

  it('searches also in what waits for "Show more"', async () => {
    open(services(14));
    await userEvent.type(search(), 'service 14');
    expect(names().map((el) => el.textContent)).toEqual(['Service 14']);
    expect(screen.queryByRole('button', { name: /Show more/ })).not.toBeInTheDocument();
  });

  it('offers to clear a search without matches', async () => {
    open(services(2));
    await userEvent.type(search(), 'xyz');
    expect(screen.getByRole('status')).toHaveTextContent('Nothing was found');
    await userEvent.click(screen.getByRole('button', { name: 'Show all services' }));
    expect(names()).toHaveLength(2);
    expect(search()).toHaveValue('');
  });

  describe('images', () => {
    const previews = () => screen.queryAllByRole('button', { name: /enlarge image/ });
    const placeholders = () => screen.queryAllByText('S');
    const sources = () => previews().map((b) => b.querySelector('img')?.getAttribute('src'));

    it.each([
      [0, 1],
      [1, 0],
      [3, 0],
    ])('shows %i previews and %i placeholders', (count, without) => {
      open([service(1, { images: [2, 1, 3].slice(0, count).map((number) => image(number)) })]);
      // In the order of the API.
      expect(sources()).toEqual(
        [2, 1, 3].slice(0, count).map((number) => `https://media.example/${number}.webp`),
      );
      expect(placeholders()).toHaveLength(without);
    });

    it('puts a placeholder in place of a broken image and keeps the other', () => {
      open([service(1, { images: [image(1), image(2)] })]);
      fireEvent.error(previews()[0]!.querySelector('img')!);
      expect(placeholders()).toHaveLength(1);
      expect(sources()).toEqual([undefined, 'https://media.example/2.webp']);
    });

    it('enlarges the chosen one with the others of this service only', async () => {
      open([
        service(1, { images: [image(1), image(2), image(3)] }),
        service(2, { images: [image(4)] }),
      ]);
      const second = previews()[1]!;
      await userEvent.click(second);
      const dialog = within(screen.getByRole('dialog', { name: 'Service 1' }));
      expect(dialog.getByRole('img', { name: 'Service 1: 2 of 3' })).toBeVisible();
      const seen = [];
      for (let i = 0; i < 3; i++) {
        await userEvent.click(dialog.getByRole('button', { name: 'Next image' }));
        seen.push(dialog.getByRole('img').getAttribute('src'));
      }
      expect(seen).toEqual([3, 1, 2].map((number) => `https://media.example/${number}.webp`));
      await userEvent.keyboard('{Escape}');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(second).toHaveFocus();
    });
  });

  describe('booking', () => {
    const note = () => screen.queryByRole('note');

    it('leads to the booking page of each service, and names it', () => {
      open(services(2));
      const links = screen.getAllByRole('link', { name: /^Book: / });
      expect(links.map((link) => link.getAttribute('href'))).toEqual(
        services(2).map(({ id }) => `/business/anna/book/${id}`),
      );
      expect(screen.getByRole('link', { name: 'Book: Service 2' })).toHaveTextContent('Book');
      // Everything can be booked online.
      expect(note()).not.toBeInTheDocument();
    });

    it('has no button for a service that is booked with the salon, and says so', () => {
      open([service(1), service(2, { is_bookable: false })]);
      expect(names()).toHaveLength(2);
      expect(screen.getAllByRole('link')).toHaveLength(1);
      expect(screen.queryByRole('button', { name: /Book/ })).not.toBeInTheDocument();
      expect(note()).toHaveTextContent('booked directly with the salon');
    });
  });
});
