import { useAdminBusinessesQuery } from '@salonhub/shared/queries/admin';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTokens, storeTokens } from '@/lib/api';
import { answer, listOf } from '@/test/business';
import { router, usePathname } from '@/test/navigation';
import { authResult, renderApp, user } from '@/test/render';
import { AdminPanel } from './AdminPanel';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

function Page() {
  useAdminBusinessesQuery();
  return <p>Content</p>;
}
const open = (is_admin: boolean) =>
  renderApp(
    <AdminPanel>
      <Page />
    </AdminPanel>,
    ({ get }) => answer(get, { '/users/me': { ...user, is_admin }, '/admin/businesses': listOf() }),
  );
const adminRequests = (get: { mock: { calls: unknown[][] } }) =>
  get.mock.calls.filter(([url]) => String(url).startsWith('/admin'));

describe('AdminPanel', () => {
  it('shows an admin the page and the navigation', async () => {
    usePathname.mockReturnValue('/admin/businesses/[business_id]');
    const { api } = open(true);
    expect(await screen.findByText('Content')).toBeVisible();
    expect(adminRequests(api.get)).toHaveLength(1);
    const links = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
    expect(links).toEqual(['/admin', '/admin/suggestions', '/admin/admins']);
  });

  it('is not found for anybody else and asks for no admin data', async () => {
    const { api } = open(false);
    expect(await screen.findByRole('alert')).toHaveTextContent('This page was not found');
    expect(screen.queryByText('Content')).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(adminRequests(api.get)).toHaveLength(0);
  });

  it('sends a visitor to login and back', async () => {
    clearTokens();
    const { api } = open(true);
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith({
        pathname: '/login',
        query: { redirect: window.location.pathname },
      }),
    );
    expect(api.get).not.toHaveBeenCalled();
  });

  it('opens the navigation with a button on a small screen', async () => {
    open(true);
    const button = await screen.findByRole('button', { name: 'Menu' });
    const nav = screen.getByRole('navigation', { name: 'Admin menu' });
    expect(nav).toHaveAttribute('data-open', 'false');
    await userEvent.click(button);
    expect(nav).toHaveAttribute('data-open', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(nav).toHaveAttribute('data-open', 'false');
  });
});
