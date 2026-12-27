import type { BusinessReview } from '@salonhub/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storeTokens } from '@/lib/api';
import { answer, answers, business } from '@/test/business';
import { authResult, renderApp } from '@/test/render';
import { findToast } from '@/test/toasts';
import { BusinessReviewList } from './BusinessReviewList';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

const URL = `/businesses/${business.id}/reviews`;
const review = (changes: Partial<BusinessReview> = {}): BusinessReview => ({
  id: '3f2b8c1e-5d47-4a9b-8c6d-000000000001',
  rating: 4,
  text: 'Nice',
  reply_text: null,
  replied_at: null,
  created_at: '2026-05-05T07:00:00.000Z',
  author: { first_name: 'Iryna', last_name: 'Melnyk' },
  employee: { first_name: 'Olha', last_name: 'Bondar' },
  procedure: { name: 'Manicure' },
  status: 'PUBLISHED',
  visit_starts_at: '2026-05-04T07:00:00.000Z',
  can_delete_reply: false,
  ...changes,
});
const answered = review({
  reply_text: 'Thank you',
  replied_at: '2026-05-06T07:00:00.000Z',
  can_delete_reply: true,
});
const page = (items: BusinessReview[]) => ({
  items,
  total: items.length,
  page: 1,
  page_size: 20,
  unanswered: items.filter((item) => !item.reply_text).length,
});

async function open(items: BusinessReview[], current = business) {
  const app = renderApp(<BusinessReviewList business_id={current.id} />, ({ get }) =>
    answer(get, { ...answers(current), [URL]: page(items) }),
  );
  await screen.findByRole('tablist');
  return app;
}
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const box = () => screen.getByRole('textbox', { name: 'Your reply' });

describe('BusinessReviewList', () => {
  it('shows a review with its visit', async () => {
    await open([review()]);
    const article = await screen.findByRole('article');
    for (const text of ['Iryna Melnyk', 'Nice', 'May 4, 2026', 'Manicure', 'Olha Bondar']) {
      expect(article).toHaveTextContent(text);
    }
    expect(within(article).getByRole('img', { name: '4 of 5' })).toBeVisible();
  });

  it('asks only for those without a reply with the filter', async () => {
    const { api } = await open([]);
    expect(await screen.findByText('No client has left a review yet')).toBeVisible();
    await userEvent.click(screen.getByRole('tab', { name: 'Without reply' }));
    expect(await screen.findByText('There is nothing to answer')).toBeVisible();
    expect(api.get).toHaveBeenCalledWith(URL, { params: { page: 1, unanswered: true } });
  });

  it('keeps a typed reply while the other filter is shown', async () => {
    await open([review()]);
    await screen.findByRole('article');
    await press('Reply');
    await userEvent.type(box(), 'Half');
    await userEvent.click(screen.getByRole('tab', { name: 'Without reply' }));
    await userEvent.click(screen.getByRole('tab', { name: 'All' }));
    expect(box()).toHaveValue('Half');
  });

  it('saves a reply', async () => {
    const { api } = await open([review()]);
    await screen.findByRole('article');
    await press('Reply');
    await press('Save');
    expect(await screen.findByRole('alert')).toHaveTextContent('Write the reply');
    expect(api.put).not.toHaveBeenCalled();
    await userEvent.type(box(), 'Thanks');
    api.put.mockResolvedValue(undefined);
    await press('Save');
    expect(api.put).toHaveBeenCalledExactlyOnceWith(`${URL}/${review().id}/reply`, {
      reply_text: 'Thanks',
    });
    expect(await findToast('success')).toHaveTextContent('The reply is saved');
    await waitFor(() => expect(screen.queryByRole('textbox')).not.toBeInTheDocument());
  });

  it('keeps the typed text when saving fails', async () => {
    const { api } = await open([answered]);
    await screen.findByRole('article');
    await press('Edit reply');
    expect(box()).toHaveValue('Thank you');
    await userEvent.type(box(), '!');
    api.put.mockRejectedValue(new Error('x'));
    await press('Save');
    await findToast('error');
    expect(box()).toHaveValue('Thank you!');
  });

  it('deletes a reply only after a confirmation', async () => {
    const { api } = await open([answered]);
    await screen.findByRole('article');
    await press('Delete reply');
    expect(api.delete).not.toHaveBeenCalled();
    api.delete.mockResolvedValue(undefined);
    await press('Delete');
    expect(api.delete).toHaveBeenCalledExactlyOnceWith(`${URL}/${answered.id}/reply`);
    expect(await findToast('success')).toHaveTextContent('The reply is deleted');
  });

  it('offers only editing for an old reply', async () => {
    await open([{ ...answered, can_delete_reply: false }]);
    await screen.findByRole('article');
    expect(screen.getByRole('button', { name: 'Edit reply' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Delete reply' })).not.toBeInTheDocument();
  });

  it('marks a hidden review, which cannot be answered', async () => {
    await open([review({ status: 'HIDDEN' })]);
    expect(await screen.findByText('Hidden by SalonHub')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Reply' })).not.toBeInTheDocument();
  });

  it('is closed to an employee', async () => {
    const { api } = renderApp(<BusinessReviewList business_id={business.id} />, ({ get }) =>
      answer(get, answers({ ...business, my_role: 'EMPLOYEE' })),
    );
    expect(await screen.findByText('You have no access to this page')).toBeVisible();
    expect(api.get).not.toHaveBeenCalledWith(URL, expect.anything());
  });
});
