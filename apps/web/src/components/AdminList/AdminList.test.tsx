import type { Admin, AdminInvite } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { queryKeys } from '@salonhub/shared/queries';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { answer } from '@/test/business';
import { renderApp, user } from '@/test/render';
import { findToast } from '@/test/toasts';
import { AdminList } from './AdminList';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => vi.clearAllMocks());

const me: Admin = {
  id: user.id,
  first_name: 'Anna',
  last_name: 'Koval',
  email: 'anna@example.com',
};
const petro: Admin = {
  id: '8d4f6b80-2a3e-4f5b-9c74-9e0d1f2a3b4c',
  first_name: 'Petro',
  last_name: null,
  email: 'petro@example.com',
};
const invite: AdminInvite = {
  id: '9e5a7c91-3b4f-4a6c-8d85-0f1e2a3b4c0d',
  email: 'new@example.com',
  status: 'PENDING',
  expires_at: '2026-01-07T08:00:00.000Z',
  created_at: '2026-01-05T08:00:00.000Z',
};
const token = 'a'.repeat(43);
const answersOf = (admins: Admin[], invites: AdminInvite[]) => ({
  '/users/me': user,
  '/admin/admins': admins,
  '/admin/invites': invites,
});
const open = async (admins = [me, petro], invites: AdminInvite[] = []) => {
  const app = renderApp(<AdminList />, ({ get }) => answer(get, answersOf(admins, invites)));
  await screen.findByText('Anna Koval');
  await screen.findByRole('heading', { name: 'Pending invites' });
  return app;
};
const row = (text: string) => screen.getByText(text).closest('li')!;
const confirm = (name: string) =>
  userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }));
const create = async (email: string) => {
  await userEvent.type(screen.getByLabelText('Email'), email);
  await userEvent.click(screen.getByRole('button', { name: 'Create an invite link' }));
};

describe('AdminList', () => {
  it('shows all admins, marks oneself and offers to remove only others', async () => {
    await open();
    expect(await within(row('Anna Koval')).findByText('You')).toBeVisible();
    expect(within(row('Anna Koval')).queryByRole('button')).not.toBeInTheDocument();
    expect(row('Petro')).toHaveTextContent('petro@example.com');
    expect(within(row('Petro')).getByRole('button', { name: 'Remove' })).toBeVisible();
  });

  it('removes an admin after a confirmation', async () => {
    const { api } = await open();
    api.delete.mockResolvedValue('');
    await userEvent.click(within(row('Petro')).getByRole('button', { name: 'Remove' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Their account stays');
    expect(api.delete).not.toHaveBeenCalled();
    answer(api.get, answersOf([me], []));
    await confirm('Remove');
    await waitFor(() => expect(screen.queryByText('Petro')).not.toBeInTheDocument());
    expect(api.delete).toHaveBeenCalledExactlyOnceWith(`/admin/admins/${petro.id}`);
    // Their invites have ended too.
    expect(api.get.mock.calls.filter(([url]) => url === '/admin/invites')).toHaveLength(2);
  });

  it('shows a failed removal', async () => {
    const { api } = await open();
    api.delete.mockRejectedValue(new ApiError('x', { status: 403, code: 'FORBIDDEN' }));
    await userEvent.click(within(row('Petro')).getByRole('button', { name: 'Remove' }));
    await confirm('Remove');
    expect(await findToast('error')).toHaveTextContent('You do not have permission');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Petro')).toBeVisible();
  });

  it('shows the link of a new invite once, and never stores it with the list', async () => {
    const { api, queryClient } = await open();
    api.post.mockResolvedValue({ ...invite, token });
    answer(api.get, answersOf([me, petro], [invite]));
    await create(' new@example.com');
    expect(await screen.findByLabelText('Invite link')).toHaveValue(
      `${window.location.origin}/en/admin/invite/${token}`,
    );
    expect(screen.getByText(/Send it yourself.*valid until January 7, 2026/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Copy the link' })).toBeVisible();
    expect(api.post).toHaveBeenCalledExactlyOnceWith('/admin/invites', {
      email: 'new@example.com',
    });
    expect(await screen.findByText('new@example.com')).toBeVisible();
    expect(screen.getByLabelText('Email')).toHaveValue('');
    expect(JSON.stringify(queryClient.getQueryData(queryKeys.adminInvites))).not.toContain(token);
  });

  it('lists a pending invite without its link', async () => {
    await open([me], [invite]);
    expect(await screen.findByText('new@example.com')).toBeVisible();
    expect(screen.getByText(/Valid until January 7, 2026/)).toBeVisible();
    expect(screen.queryByLabelText('Invite link')).not.toBeInTheDocument();
  });

  it('checks the email and explains that somebody is an admin already', async () => {
    const { api } = await open();
    await create('petro');
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a valid email');
    expect(api.post).not.toHaveBeenCalled();
    api.post.mockRejectedValue(new ApiError('x', { status: 409, code: 'ALREADY_ADMIN' }));
    await create('@example.com');
    expect(await screen.findByText('This person is already an admin')).toBeVisible();
    expect(screen.getByLabelText('Email')).toHaveValue('petro@example.com');
  });

  it('revokes an invite after a confirmation, and its link disappears', async () => {
    const { api } = await open();
    api.post.mockResolvedValue({ ...invite, token });
    api.delete.mockResolvedValue('');
    answer(api.get, answersOf([me, petro], [invite]));
    await create('new@example.com');
    await screen.findByLabelText('Invite link');
    await userEvent.click(await screen.findByRole('button', { name: 'Revoke' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('new@example.com');
    answer(api.get, answersOf([me, petro], []));
    await confirm('Revoke');
    expect(await screen.findByText('No invite is pending')).toBeVisible();
    expect(api.delete).toHaveBeenCalledExactlyOnceWith(`/admin/invites/${invite.id}`);
    expect(screen.queryByLabelText('Invite link')).not.toBeInTheDocument();
  });
});
