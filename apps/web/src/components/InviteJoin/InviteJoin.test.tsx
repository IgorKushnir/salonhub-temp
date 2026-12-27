import { ApiError } from '@salonhub/shared/api';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTokens, storeTokens } from '@/lib/api';
import { business } from '@/test/business';
import { router } from '@/test/navigation';
import { authResult, renderApp } from '@/test/render';
import { findToast, toasts } from '@/test/toasts';
import { InviteJoin } from './InviteJoin';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

const token = 'token'.repeat(9);
const refused = (code: string, status = 409) => new ApiError('x', { status, code });
const render = (answers: { preview?: unknown; accept?: unknown } = {}) =>
  renderApp(<InviteJoin token={token} />, ({ post }) =>
    post.mockImplementation((path: string) => {
      const {
        preview = { business_name: 'Nails by Anna', role: 'MANAGER', email: 'olha@example.com' },
        accept = { business_id: business.id },
      } = answers;
      const value = path === '/invites/preview' ? preview : accept;
      return value instanceof Error ? Promise.reject(value) : Promise.resolve(value);
    }),
  );
const join = async () => userEvent.click(await screen.findByRole('button', { name: 'Join' }));

describe('InviteJoin', () => {
  it('shows the business, the role and the account, and joins only after a confirmation', async () => {
    const { api } = render();
    expect(await screen.findByText(/“Nails by Anna” invites you.*Manager/)).toBeVisible();
    expect(await screen.findByText(/Anna Koval \(anna@example.com\)/)).toBeVisible();
    expect(api.post).toHaveBeenCalledExactlyOnceWith('/invites/preview', { token });
    await join();
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledExactlyOnceWith({
        pathname: '/businesses/[business_id]',
        params: { business_id: business.id },
      }),
    );
    expect(api.post).toHaveBeenLastCalledWith('/invites/accept', { token });
    expect(await findToast('success')).toHaveTextContent('You have joined the business');
  });

  it.each([
    ['Create an account', '/registration'],
    ['I already have an account', '/login'],
  ])('sends a visitor who chooses "%s" there and back', async (name, pathname) => {
    clearTokens();
    const { api } = render();
    await userEvent.click(await screen.findByRole('button', { name }));
    expect(router.push).toHaveBeenCalledExactlyOnceWith({
      pathname,
      query: { redirect: window.location.pathname },
    });
    expect(screen.queryByRole('button', { name: 'Join' })).not.toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
    expect(api.post).toHaveBeenCalledOnce();
  });

  it.each([
    ['used, revoked or expired', refused('INVITE_NOT_VALID')],
    ['unknown', refused('NOT_FOUND', 404)],
    ['too short', refused('VALIDATION_FAILED', 400)],
  ])('explains that a link is not valid: %s', async (_, preview) => {
    render({ preview });
    expect(await screen.findByRole('alert')).toHaveTextContent('Ask the business for a new one');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('explains it also when somebody was faster', async () => {
    render({ accept: refused('INVITE_NOT_VALID') });
    await join();
    expect(await screen.findByRole('alert')).toHaveTextContent('This link is not valid');
    expect(toasts('error')).toEqual([]);
  });

  it('refuses somebody who already works there', async () => {
    render({ accept: refused('ALREADY_EMPLOYEE') });
    await join();
    expect(await findToast('error')).toHaveTextContent('You already work in this business');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it.each([
    [new ApiError('Network Error'), 'Could not load the data'],
    [refused('TOO_MANY_REQUESTS', 429), 'Too many attempts'],
  ])('offers to try again after %s', async (preview, text) => {
    const { api } = render({ preview });
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    api.post.mockResolvedValue({ business_name: 'Nails by Anna', role: 'EMPLOYEE' });
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(/Nails by Anna/)).toBeVisible();
  });
});
