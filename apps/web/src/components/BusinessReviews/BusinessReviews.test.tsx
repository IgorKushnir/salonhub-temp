import type { PublicReview } from '@salonhub/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { review, reviewPage } from '@/test/market';
import { renderApp } from '@/test/render';
import { BusinessReviews, type FirstReviews } from './BusinessReviews';

const business = { slug: 'anna', timezone: 'Europe/Kyiv', rating_avg: 4.6, reviews_count: 25 };
const first = (page: FirstReviews['pages'][number]): FirstReviews => ({
  pages: [page],
  pageParams: [1],
});
const only = (item: PublicReview, locale?: 'ua') =>
  renderApp(
    <BusinessReviews
      business={business}
      first={first({ ...reviewPage(1, 0, 1), items: [item] })}
    />,
    undefined,
    locale,
  );
const texts = () => screen.getAllByText(/^Review \d+$/).map((el) => el.textContent);
const more = () => screen.getByRole('button', { name: 'More reviews' });

describe('BusinessReviews', () => {
  it('starts with the reviews of the server and adds the next ones below', async () => {
    const { api } = renderApp(
      <BusinessReviews business={business} first={first(reviewPage(1, 10, 25))} />,
    );
    expect(screen.getByText('4.6 (25 reviews)')).toBeVisible();
    expect(texts()).toHaveLength(10);
    expect(api.get).not.toHaveBeenCalled();
    // A new review has moved the tenth one to the second page.
    api.get.mockResolvedValue(reviewPage(10, 10, 26, 2));
    await userEvent.click(more());
    expect(api.get).toHaveBeenCalledExactlyOnceWith('/businesses/by-slug/anna/reviews', {
      params: { page: 2, page_size: 10 },
    });
    await screen.findByText('Review 19');
    expect(texts()).toEqual(Array.from({ length: 19 }, (_, i) => `Review ${i + 1}`));
  });

  it('keeps the loaded reviews when more cannot be loaded', async () => {
    const { api } = renderApp(
      <BusinessReviews business={business} first={first(reviewPage(1, 10, 25))} />,
    );
    api.get.mockRejectedValue(new Error('x'));
    await userEvent.click(more());
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load more reviews');
    expect(texts()).toHaveLength(10);
    api.get.mockResolvedValue(reviewPage(11, 10, 25, 2));
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Review 20')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows a review without a text', () => {
    only(review(1, { text: null, rating: 4 }));
    const article = within(screen.getByRole('article'));
    expect(article.getByText('Iryna Melnyk')).toBeVisible();
    expect(article.getByText('May 4, 2026')).toBeVisible();
    expect(article.getByRole('img', { name: '4 of 5' })).toBeVisible();
    expect(article.getByText('Employee: Olha Bondar')).toBeVisible();
    expect(article.getByText('Manicure')).toBeVisible();
  });

  it('does not show the placeholder of a last name that is not known', () => {
    only(review(1, { employee: { first_name: 'Olha', last_name: '-' } }));
    expect(screen.getByText('Employee: Olha')).toBeVisible();
  });

  it('shows the reply of the business', () => {
    only(review(1, { reply_text: 'Thank you!' }));
    expect(screen.getByText('Reply of the business')).toBeVisible();
    expect(screen.getByText('Thank you!')).toBeVisible();
  });

  it.each([
    [undefined, 'Deleted user'],
    ['ua' as const, 'Видалений користувач'],
  ])('names a deleted author in the language of the page', (locale, name) => {
    only(review(1, { author: null }), locale);
    expect(screen.getByText(name)).toBeVisible();
  });

  it('writes the date of the place of the business', () => {
    only(review(1, { created_at: '2026-05-04T22:30:00.000Z' }));
    expect(screen.getByText('May 5, 2026')).toBeVisible();
  });

  it('is absent without reviews', () => {
    renderApp(
      <BusinessReviews
        business={{ ...business, rating_avg: 0, reviews_count: 0 }}
        first={first(reviewPage(1, 0, 0))}
      />,
    );
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });
});
