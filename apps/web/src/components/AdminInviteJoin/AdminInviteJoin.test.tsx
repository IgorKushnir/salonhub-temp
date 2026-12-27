import { ApiError } from '@salonhub/shared/api';
import { queryKeys } from '@salonhub/shared/queries';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTokens, storeTokens } from '@/lib/api';
import { router } from '@/test/navigation';
import { authResult, renderApp } from '@/test/render';
import { findToast, toasts } from '@/test/toasts';
import { AdminInviteJoin } from './AdminInviteJoin';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

const token = 'token'.repeat(9);
const refused = (code: string, status = 409) => new ApiError('x', { status, code });
const render = (answers: { preview?: unknown; accept?: unknown } = {}) =>
  renderApp(<AdminInviteJoin token={token} />, ({ post }) =>
    post.mockImplementation((path: string) => {
      const { preview = { expires_at: '2026-01-05T08:00:00.000Z' }, accept = '' } = answers;
      const value = path === '/admin-invites/preview' ? preview : accept;
      return value instanceof Error ? Promise.reject(value) : Promise.resolve(value);
    }),
  );
const accept = async () =>
  userEvent.click(await screen.findByRole('button', { name: 'Become an admin' }));

describe('AdminInviteJoin', () => {
  it('names the account and opens the panel only after a confirmation', async () => {
    const { api, queryClient } = render();
    expect(await screen.findByText(/Anna Koval \(anna@example.com\)/)).toBeVisible();
    expect(screen.getByText(/valid until January 5, 2026/)).toBeVisible();
    expect(api.post).toHaveBeenCalledExactlyOnceWith('/admin-invites/preview', { token });
    await accept();
    await waitFor(() => expect(router.replace).toHaveBeenCalledExactlyOnceWith('/admin'));
    expect(api.post).toHaveBeenLastCalledWith('/admin-invites/accept', { token });
    // The profile loads again, so the link in the header appears.
    expect(api.get.mock.calls.filter(([url]) => url === '/users/me')).toHaveLength(2);
    expect(queryClient.getQueryState(queryKeys.me)).toBeDefined();
  });

  it.each([
    ['Create an account', '/registration'],
    ['I already have an account', '/login'],
  ])('sends a visitor who chooses "%s" there and back', async (name, pathname) => {
    clearTokens();
    render();
    await userEvent.click(await screen.findByRole('button', { name }));
    expect(router.push).toHaveBeenCalledExactlyOnceWith({
      pathname,
      query: { redirect: window.location.pathname },
    });
  });

  it('explains that the link is for a different email', async () => {
    render({ accept: refused('INVITE_OTHER_EMAIL') });
    await accept();
    expect(await findToast('error')).toHaveTextContent('Sign in with the address');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it.each([
    ['used, revoked or expired', refused('INVITE_NOT_VALID')],
    ['unknown', refused('NOT_FOUND', 404)],
  ])('explains that a link is not valid: %s', async (_, preview) => {
    render({ preview });
    expect(await screen.findByRole('alert')).toHaveTextContent('Ask an admin for a new one');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('explains it also when the invite was revoked meanwhile', async () => {
    render({ accept: refused('INVITE_NOT_VALID') });
    await accept();
    expect(await screen.findByRole('alert')).toHaveTextContent('This link is not valid');
    expect(toasts('error')).toEqual([]);
  });
});
