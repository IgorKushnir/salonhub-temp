import type { OwnedBusinessDetails } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { queryKeys, useBusinessQuery } from '@salonhub/shared/queries';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { answer, answers, business } from '@/test/business';
import { renderApp } from '@/test/render';
import { findToast } from '@/test/toasts';
import { BusinessApproval } from './BusinessApproval';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));
beforeEach(() => vi.clearAllMocks());

const REASON = 'Add a description';
const complete: OwnedBusinessDetails = { ...business, missing_for_review: [] };
const waiting: OwnedBusinessDetails = {
  ...complete,
  status: 'PENDING_REVIEW',
  submitted_at: '2026-01-05T08:00:00.000Z',
};
const rejected: OwnedBusinessDetails = {
  ...complete,
  status: 'REJECTED',
  submitted_at: '2026-01-05T08:00:00.000Z',
  latest_decision: { action: 'REJECT', reason: REASON, created_at: '2026-01-06T08:00:00.000Z' },
};

/** The block with the business from the cache, as on the home page. */
function Loaded() {
  const { data } = useBusinessQuery(business.id);
  return data ? <BusinessApproval business={data} /> : null;
}
const open = async (current: OwnedBusinessDetails) => {
  const app = renderApp(<Loaded />, ({ get }) => answer(get, answers(current)));
  await screen.findByRole('region', { name: 'Approval' });
  return app;
};
const sendButton = () => screen.queryByRole('button', { name: /^Send for approval/ });

describe('BusinessApproval', () => {
  const texts = {
    DRAFT: ['Draft', 'SalonHub checks each business before clients see it'],
    PENDING_REVIEW: ['Waiting for approval', 'Waiting since January 5, 2026'],
    PUBLISHED: ['Approved', 'Clients can see it'],
    REJECTED: ['Rejected', `Reason: ${REASON}`],
    HIDDEN: ['Hidden', 'Clients cannot see it'],
  } as const;
  const cases = (Object.keys(texts) as (keyof typeof texts)[]).flatMap((status) =>
    (['OWNER', 'MANAGER', 'EMPLOYEE'] as const).map((my_role) => ({ status, my_role })),
  );
  it.each(cases)('shows $status to $my_role', async ({ status, my_role }) => {
    await open({ ...rejected, status, my_role });
    const block = screen.getByRole('region');
    for (const text of texts[status]) expect(block).toHaveTextContent(text);
    const sends = my_role === 'OWNER' && (status === 'DRAFT' || status === 'REJECTED');
    expect(Boolean(sendButton())).toBe(sends);
    if (status !== 'REJECTED' && status !== 'HIDDEN') expect(block).not.toHaveTextContent(REASON);
  });

  it('names what is missing with links and cannot be sent', async () => {
    await open(business);
    const links = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
    const url = `/businesses/${business.id}`;
    expect(links).toEqual([`${url}/location`, `${url}/working-hours`, `${url}/procedures`]);
    expect(sendButton()).toBeDisabled();
  });

  it('shows an employee what is missing without links to pages they cannot open', async () => {
    await open({ ...business, my_role: 'EMPLOYEE' });
    expect(screen.getByText('A location')).toBeVisible();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('says what is missing while the business waits', async () => {
    await open({ ...waiting, missing_for_review: ['active_procedure'] });
    expect(screen.getByRole('link', { name: 'At least one active procedure' })).toBeVisible();
  });

  it('sends a complete draft and shows since when it waits', async () => {
    const { api, queryClient } = await open(complete);
    api.post.mockResolvedValue(waiting);
    await userEvent.click(sendButton()!);
    expect(await screen.findByText(/Waiting since January 5, 2026 at 10:00/)).toBeVisible();
    expect(api.post).toHaveBeenCalledExactlyOnceWith(`/businesses/${business.id}/submit`);
    expect(sendButton()).not.toBeInTheDocument();
    expect(queryClient.getQueryData(queryKeys.business(business.id))).toEqual(waiting);
  });

  it('offers to send a rejected business again', async () => {
    const { api } = await open(rejected);
    api.post.mockResolvedValue(waiting);
    await userEvent.click(screen.getByRole('button', { name: 'Send for approval again' }));
    expect(await screen.findByText(/Waiting since/)).toBeVisible();
    expect(screen.queryByText(/Reason/)).not.toBeInTheDocument();
  });

  it('keeps the status after a failure and shows what is missing by now', async () => {
    const { api } = await open(complete);
    api.post.mockRejectedValue(new ApiError('x', { status: 422, code: 'NOT_READY_FOR_REVIEW' }));
    answer(api.get, answers({ ...business, missing_for_review: ['active_procedure'] }));
    await userEvent.click(sendButton()!);
    expect(await findToast('error')).toHaveTextContent('needed for approval is missing');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'At least one active procedure' })).toBeVisible(),
    );
    expect(screen.getByText('Draft')).toBeVisible();
  });
});

describe('hiding and showing', () => {
  const published: OwnedBusinessDetails = { ...complete, status: 'PUBLISHED' };
  const hidden: OwnedBusinessDetails = { ...complete, status: 'HIDDEN' };
  const hiddenByAdmin: OwnedBusinessDetails = {
    ...hidden,
    latest_decision: { action: 'HIDE', reason: REASON, created_at: '2026-01-06T08:00:00.000Z' },
  };
  const publicPage = () => screen.queryByRole('link', { name: 'Open the public page' });
  const hideButton = () => screen.queryByRole('button', { name: 'Hide from clients' });
  const showButton = () => screen.queryByRole('button', { name: 'Show to clients' });
  const region = () => screen.getByRole('region', { name: 'Approval' });

  it.each(['DRAFT', 'PENDING_REVIEW', 'REJECTED', 'HIDDEN', 'PUBLISHED'] as const)(
    'links to the public page only for a public business: %s',
    async (status) => {
      await open({ ...complete, status });
      if (status === 'PUBLISHED') {
        expect(publicPage()).toHaveAttribute('href', `/business/${business.slug}`);
      } else expect(publicPage()).not.toBeInTheDocument();
      expect(Boolean(hideButton())).toBe(status === 'PUBLISHED');
      expect(Boolean(showButton())).toBe(status === 'HIDDEN');
    },
  );

  it('hides after a confirmation and offers to show again', async () => {
    const { api, queryClient } = await open(published);
    api.post.mockResolvedValue(hidden);
    await userEvent.click(hideButton()!);
    const dialog = screen.getByRole('dialog', { name: 'Hide the business?' });
    expect(dialog).toHaveTextContent('Booked visits stay');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(api.post).not.toHaveBeenCalled();
    await userEvent.click(hideButton()!);
    await userEvent.click(screen.getByRole('button', { name: 'Hide' }));
    await waitFor(() => expect(showButton()).toBeEnabled());
    expect(api.post).toHaveBeenCalledExactlyOnceWith(`/businesses/${business.id}/hide`);
    expect(region()).toHaveTextContent('Hidden');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(queryClient.getQueryData(queryKeys.business(business.id))).toEqual(hidden);
  });

  it('shows the business again', async () => {
    const { api } = await open(hidden);
    expect(region()).not.toHaveTextContent('for approval first');
    api.post.mockResolvedValue(published);
    await userEvent.click(showButton()!);
    await waitFor(() => expect(publicPage()).toBeVisible());
    expect(api.post).toHaveBeenCalledExactlyOnceWith(`/businesses/${business.id}/show`);
  });

  it('says that showing needs an approval after a change', async () => {
    const { api } = await open({ ...hidden, has_unapproved_changes: true });
    expect(region()).toHaveTextContent('Showing it sends it for approval first');
    api.post.mockResolvedValue({ ...waiting, has_unapproved_changes: true });
    await userEvent.click(showButton()!);
    expect(await screen.findByText(/Waiting since/)).toBeVisible();
    expect(region()).not.toHaveTextContent('for approval first');
  });

  it('cannot be shown while something is missing', async () => {
    await open({ ...hidden, missing_for_review: ['active_procedure'] });
    expect(region()).toHaveTextContent('Still missing to show the business');
    expect(screen.getByRole('link', { name: 'At least one active procedure' })).toBeVisible();
    expect(showButton()).toBeDisabled();
  });

  it('shows the reason of an admin and no action', async () => {
    await open(hiddenByAdmin);
    expect(region()).toHaveTextContent('An administrator has hidden the business');
    expect(region()).toHaveTextContent(`Reason: ${REASON}`);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it.each([published, hidden])('gives a manager the status only: $status', async (current) => {
    await open({ ...current, my_role: 'MANAGER' });
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(Boolean(publicPage())).toBe(current.status === 'PUBLISHED');
  });

  it('keeps the status after a failure', async () => {
    const { api } = await open(published);
    api.post.mockRejectedValue(new ApiError('x', { status: 500 }));
    await userEvent.click(hideButton()!);
    await userEvent.click(screen.getByRole('button', { name: 'Hide' }));
    expect(await findToast('error')).toHaveTextContent('Something went wrong');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(publicPage()).toBeVisible();
    expect(hideButton()).toBeEnabled();
  });

  it('explains a refusal and reads the business again', async () => {
    const { api } = await open(hidden);
    api.post.mockRejectedValue(new ApiError('x', { status: 409, code: 'HIDDEN_BY_ADMIN' }));
    answer(api.get, answers(hiddenByAdmin));
    await userEvent.click(showButton()!);
    expect(await findToast('error')).toHaveTextContent('only SalonHub can show it again');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await waitFor(() => expect(region()).toHaveTextContent(`Reason: ${REASON}`));
    expect(showButton()).not.toBeInTheDocument();
  });
});
