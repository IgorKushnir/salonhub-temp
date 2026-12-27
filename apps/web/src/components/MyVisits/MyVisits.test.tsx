import type { ClientVisit } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTokens, storeTokens } from '@/lib/api';
import { router } from '@/test/navigation';
import { authResult, renderApp } from '@/test/render';
import { findToast } from '@/test/toasts';
import { MyVisits } from './MyVisits';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

const visit = (changes: Partial<ClientVisit> = {}): ClientVisit => ({
  id: '3f2b8c1e-5d47-4a9b-8c6d-000000000001',
  starts_at: '2026-05-04T07:00:00.000Z',
  ends_at: '2026-05-04T08:00:00.000Z',
  status: 'COMPLETED',
  price: 80000,
  currency: 'UAH',
  duration_min: 60,
  business: {
    name: 'Nails by Anna',
    timezone: 'Europe/Kyiv',
    slug: 'anna',
    location: {
      address: 'Main 1',
      city: { slug: 'kyiv', name: { en: 'Kyiv', ua: 'Київ' }, region: null },
    },
  },
  procedure: { name: 'Manicure' },
  employee: { first_name: 'Olha', last_name: 'Bondar' },
  review: null,
  can_review: true,
  ...changes,
});
const page = (items: ClientVisit[], total = items.length, number = 1) => ({
  items,
  total,
  page: number,
  page_size: 20,
});
type Get = (url: string, config: { params: { period: string; page: number } }) => Promise<unknown>;

/** The page with these past visits, on the tab of the past ones. */
async function openPast(...past: ClientVisit[]) {
  const app = renderApp(<MyVisits />, ({ get }) =>
    get.mockImplementation(((_url, { params }) =>
      Promise.resolve(page(params.period === 'past' ? past : []))) as Get),
  );
  await userEvent.click(screen.getByRole('tab', { name: 'Past' }));
  return app;
}
const review = () => userEvent.click(screen.getByRole('button', { name: 'Leave a review' }));
const send = () => userEvent.click(screen.getByRole('button', { name: 'Send' }));
const star = (rating: number) => screen.getByRole('radio', { name: `${rating} of 5` });

describe('MyVisits', () => {
  it('sends a visitor to login', () => {
    clearTokens();
    renderApp(<MyVisits />);
    expect(router.replace).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/login' }));
  });

  it('shows a visit with a link to the business', async () => {
    await openPast(visit());
    expect(await screen.findByRole('link', { name: 'Nails by Anna' })).toHaveAttribute(
      'href',
      '/business/anna',
    );
    const article = screen.getByRole('article');
    for (const text of ['Main 1', 'Kyiv', 'May 4, 2026', 'Manicure', 'Olha Bondar', 'Completed']) {
      expect(article).toHaveTextContent(text);
    }
  });

  it('has no link and no button for a business that is gone', async () => {
    const gone = visit({ can_review: false });
    await openPast({ ...gone, business: { ...gone.business, slug: null } });
    expect(await screen.findByRole('article')).toHaveTextContent('Nails by Anna');
    expect(screen.queryByRole('link', { name: 'Nails by Anna' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Leave a review' })).not.toBeInTheDocument();
  });

  it('says that there are no visits and leads to the search', async () => {
    await openPast();
    expect(await screen.findByText('You have no past visits')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Find a salon' })).toHaveAttribute('href', '/salons');
  });

  it('offers to try again when loading fails, instead of "no visits"', async () => {
    const { api } = renderApp(<MyVisits />, ({ get }) => get.mockRejectedValue(new Error('x')));
    const retry = await screen.findByRole('button', { name: 'Try again' }, { timeout: 5000 });
    expect(screen.queryByText('You have no upcoming visits')).not.toBeInTheDocument();
    api.get.mockResolvedValue(page([visit({ status: 'SCHEDULED', can_review: false })]));
    await userEvent.click(retry);
    expect(await screen.findByRole('article')).toBeVisible();
  }, 10_000);

  it('loads more visits', async () => {
    const next = visit({ id: '3f2b8c1e-5d47-4a9b-8c6d-000000000002' });
    renderApp(<MyVisits />, ({ get }) =>
      get.mockImplementation(((_url, { params }) =>
        Promise.resolve(page([params.page === 1 ? visit() : next], 21, params.page))) as Get),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Show more' }));
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(2));
  });

  it('shows a visit once when it comes on two pages', async () => {
    // A visit that ended meanwhile has moved the others to the next page.
    const next = visit({ id: '3f2b8c1e-5d47-4a9b-8c6d-000000000002' });
    renderApp(<MyVisits />, ({ get }) =>
      get.mockImplementation(((_url, { params }) =>
        Promise.resolve(
          page(params.page === 1 ? [visit()] : [visit(), next], 21, params.page),
        )) as Get),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Show more' }));
    await waitFor(() => expect(screen.getAllByRole('article').length).toBeGreaterThan(1));
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });

  it('asks for stars before sending', async () => {
    const { api } = await openPast(visit());
    await screen.findByRole('article');
    await review();
    await send();
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose from 1 to 5 stars');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('sends the review and confirms it', async () => {
    const { api } = await openPast(visit());
    await screen.findByRole('article');
    await review();
    await userEvent.click(star(4));
    await userEvent.type(screen.getByRole('textbox'), ' Nice ');
    api.post.mockResolvedValue(undefined);
    await send();
    expect(api.post).toHaveBeenCalledExactlyOnceWith('/reviews', {
      appointment_id: visit().id,
      rating: 4,
      text: 'Nice',
    });
    expect(await findToast('success')).toHaveTextContent('Your review is published');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('keeps the stars and the text when sending fails', async () => {
    const { api } = await openPast(visit());
    await screen.findByRole('article');
    await review();
    await userEvent.click(star(2));
    await userEvent.type(screen.getByRole('textbox'), 'Late');
    api.post.mockRejectedValue(new Error('x'));
    await send();
    await findToast('error');
    expect(star(2)).toBeChecked();
    expect(screen.getByRole('textbox')).toHaveValue('Late');
  });

  it('closes and says so when the visit has a review already', async () => {
    const { api } = await openPast(visit());
    await screen.findByRole('article');
    await review();
    await userEvent.click(star(5));
    api.post.mockRejectedValue(new ApiError('x', { status: 409, code: 'UNIQUE_CONFLICT' }));
    const loads = api.get.mock.calls.length;
    await send();
    expect(await findToast('error')).toHaveTextContent('already has your review');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.get.mock.calls.length).toBeGreaterThan(loads);
  });

  it('shows the review with the reply, and marks a hidden one', async () => {
    const written = {
      rating: 3,
      text: 'Fine',
      reply_text: 'Thank you',
      replied_at: '2026-05-06T07:00:00.000Z',
      created_at: '2026-05-05T07:00:00.000Z',
      status: 'HIDDEN' as const,
    };
    await openPast(visit({ review: written, can_review: false }));
    const article = await screen.findByRole('article');
    for (const text of ['Fine', 'Thank you', 'Reply of the business', 'Not published']) {
      expect(article).toHaveTextContent(text);
    }
  });
});
