import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BusinessCard, type BusinessCardProps } from './BusinessCard';

const show = (props: Partial<BusinessCardProps> = {}) =>
  render(
    <BusinessCard
      name="Nails by Anna"
      href="/business/anna"
      image={null}
      type="Salon"
      category="Nails"
      address="Main 1, Kyiv"
      procedures={[
        { id: 'a', name: 'Manicure', price: '800.00 UAH' },
        { id: 'b', name: 'Advice', price: 'Free' },
      ]}
      {...props}
    />,
  );

describe('BusinessCard', () => {
  it('answers the first questions and links to the business', () => {
    show();
    expect(screen.getByRole('heading', { level: 3, name: 'Nails by Anna' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Nails by Anna' })).toHaveAttribute(
      'href',
      '/business/anna',
    );
    const card = screen.getByRole('article');
    for (const text of ['Salon', 'Nails', 'Main 1, Kyiv']) expect(card).toHaveTextContent(text);
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Manicure800.00 UAH',
      'AdviceFree',
    ]);
  });

  it('shows a rating only when there is one', () => {
    const { rerender } = show();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    rerender(
      <BusinessCard
        name="Anna"
        href="/"
        image={null}
        type="Salon"
        category="Nails"
        address="Main 1"
        procedures={[]}
        rating={{ value: 4.8, label: '4.8 of 5', text: '4.8 (12)' }}
      />,
    );
    expect(screen.getByRole('img', { name: '4.8 of 5' })).toBeVisible();
    expect(screen.getByText('4.8 (12)')).toBeVisible();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('uses the image, the heading level and the link of the page', () => {
    show({
      image: '/cover.webp',
      as: 'h2',
      linkComponent: ({ href, children }) => <a href={`/en${href}`}>{children}</a>,
    });
    expect(screen.getByRole('article').querySelector('img')).toHaveAttribute('src', '/cover.webp');
    expect(screen.getByRole('heading', { level: 2 })).toBeVisible();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/en/business/anna');
  });

  it('colors the type as asked', () => {
    show({ type: 'Master', typeTone: 'success-bold' });
    expect(screen.getByText('Master')).toHaveClass('bg-success-700');
  });
});
