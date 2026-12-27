import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Pagination } from './Pagination';

const show = (page: number, total_pages: number) =>
  render(
    <Pagination
      page={page}
      total_pages={total_pages}
      hrefOf={(number) => `/list?page=${number}`}
      label="Pages"
      previousLabel="Previous page"
      nextLabel="Next page"
      pageLabel={(number) => `Page ${number}`}
    />,
  );
const names = () => screen.getAllByRole('link').map((link) => link.getAttribute('aria-label'));

describe('Pagination', () => {
  it('shows nothing for one page', () => {
    show(1, 1);
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it.each([
    [1, 2, ['Page 1', 'Page 2', 'Next page']],
    [2, 2, ['Previous page', 'Page 1', 'Page 2']],
    [5, 9, ['Previous page', 'Page 1', 'Page 4', 'Page 5', 'Page 6', 'Page 9', 'Next page']],
  ])('links to the nearby pages of %s from %s', (page, total, expected) => {
    show(page, total);
    expect(names()).toEqual(expected);
  });

  it('marks the current page and uses the given addresses', () => {
    show(2, 3);
    expect(screen.getByRole('link', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Page 1' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Next page' })).toHaveAttribute('href', '/list?page=3');
    expect(screen.getByRole('link', { name: 'Previous page' })).toHaveAttribute(
      'href',
      '/list?page=1',
    );
  });
});
