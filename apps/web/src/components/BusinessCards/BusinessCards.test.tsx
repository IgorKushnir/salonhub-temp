import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { card, uuid } from '@/test/market';
import { renderApp } from '@/test/render';
import { BusinessCards } from './BusinessCards';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

const business = card(1, {
  type: 'MASTER',
  rating_avg: 4,
  reviews_count: 1,
  procedures: [
    { id: uuid(1), name: 'Manicure', price: 80000, price_type: 'FIXED' },
    { id: uuid(2), name: 'Coating', price: 100000, price_type: 'FROM' },
    { id: uuid(3), name: 'Advice', price: null, price_type: 'FREE' },
  ],
});
const prices = () =>
  within(screen.getByRole('article'))
    .getAllByRole('listitem')
    .map((item) => item.textContent);

describe('BusinessCards', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('says what, where, how good and how much', () => {
    renderApp(<BusinessCards businesses={[business]} as="h2" />);
    const article = screen.getByRole('article');
    expect(within(article).getByRole('heading', { level: 2, name: 'Salon 1' })).toBeVisible();
    for (const text of ['Solo master', 'Nails', 'Main 1, Kyiv', '4.0 (1 review)']) {
      expect(article).toHaveTextContent(text);
    }
    expect(screen.getByRole('img', { name: '4.0 of 5' })).toBeVisible();
    expect(prices()).toEqual(['Manicure800.00 UAH', 'Coatingfrom 1000.00 UAH', 'AdviceFree']);
  });

  it('speaks Ukrainian', () => {
    renderApp(<BusinessCards businesses={[business]} />, undefined, 'ua');
    const article = screen.getByRole('article');
    for (const text of ['Нігті', 'Main 1, Київ', 'відгуків: 1']) {
      expect(article).toHaveTextContent(text);
    }
    expect(prices()).toEqual(['Manicure800.00 UAH', 'Coatingвід 1000.00 UAH', 'AdviceБезкоштовно']);
  });

  it('shows no zero rating', () => {
    renderApp(<BusinessCards businesses={[card(1)]} />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByRole('article')).not.toHaveTextContent('review');
  });

  it('shows the photo, or a placeholder without one', () => {
    vi.stubEnv('NEXT_PUBLIC_MEDIA_URL', 'https://media.example');
    const image = { id: uuid(9), kind: 'COVER' as const, storage_key: 'a.webp', variants: [] };
    renderApp(<BusinessCards businesses={[card(1, { image }), card(2, { name: 'Olha' })]} />);
    const [first, second] = screen.getAllByRole('article');
    expect(first!.querySelector('img')).toHaveAttribute('src', 'https://media.example/a.webp');
    expect(within(second!).getByText('O')).toBeVisible();
  });
});
