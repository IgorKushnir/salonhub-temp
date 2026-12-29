import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTokens, storeTokens } from '@/lib/api';
import { authResult, renderApp, user } from '@/test/render';
import { SiteHeader } from './SiteHeader';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));
vi.mock('next/navigation', () => ({
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
}));

beforeEach(() => clearTokens());

/** The API of a user who has no business, or one. */
const answers =
  (own: string[] = []) =>
  (url: string) => {
    if (url === '/businesses/working') return Promise.resolve([]);
    if (url !== '/businesses/mine') return Promise.resolve(user);
    const items = own.map((name) => ({ id: name, name }));
    return Promise.resolve({ items, total: items.length, page: 1, page_size: 20 });
  };

const menuButton = () => screen.getByRole('button', { name: 'Menu' });

describe('SiteHeader', () => {
  it('leads home and has the languages, a new business and login', () => {
    renderApp(<SiteHeader />);
    const header = within(screen.getByRole('banner'));
    expect(header.getByRole('link', { name: 'SalonHub' })).toHaveAttribute('href', '/');
    expect(header.getByRole('link', { name: 'Add a business' })).toBeInTheDocument();
    expect(header.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
    expect(header.getByRole('button', { name: 'Language: English' })).toBeInTheDocument();
  });

  it('opens the menu of a small screen and closes it with Escape', async () => {
    renderApp(<SiteHeader />);
    expect(screen.queryByText('For clients')).not.toBeInTheDocument();
    await userEvent.click(menuButton());
    expect(menuButton()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('For clients')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Log in' })).toHaveLength(2);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByText('For clients')).not.toBeInTheDocument();
  });

  it('chooses a language on a screen of its own', async () => {
    renderApp(<SiteHeader />);
    await userEvent.click(menuButton());
    await userEvent.click(screen.getByRole('button', { name: 'Language' }));
    expect(screen.getByRole('link', { name: 'English' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('link', { name: 'Українська' })).toHaveAttribute('href', '/ua/?');
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByText('For clients')).toBeInTheDocument();
  });

  it('has the pages of a signed-in user in the menu', async () => {
    storeTokens(authResult.tokens);
    renderApp(<SiteHeader />, ({ get }) => get.mockImplementation(answers()));
    await userEvent.click(menuButton());
    expect(screen.getByRole('link', { name: 'My visits' })).toHaveAttribute('href', '/visits');
    expect(screen.queryByRole('link', { name: 'Log in' })).not.toBeInTheDocument();
  });

  it('signs out from the menu of a small screen, also when the server fails', async () => {
    storeTokens(authResult.tokens);
    const { api } = renderApp(<SiteHeader />, ({ get, post }) => {
      get.mockImplementation(answers());
      post.mockRejectedValue(new Error());
    });
    await userEvent.click(menuButton());
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(api.post).toHaveBeenCalledWith('/auth/logout');
    expect(await screen.findByRole('link', { name: 'Log in' })).toBeInTheDocument();
    expect(screen.queryByText('For clients')).not.toBeInTheDocument();
  });

  it('has the own business in the menu in place of "Add a business"', async () => {
    storeTokens(authResult.tokens);
    renderApp(<SiteHeader />, ({ get }) => get.mockImplementation(answers(['Rosso'])));
    await userEvent.click(menuButton());
    // Once in the header of a wide screen, once in the menu.
    expect(await screen.findAllByRole('link', { name: 'Rosso' })).toHaveLength(2);
    expect(screen.queryByRole('link', { name: 'Add a business' })).not.toBeInTheDocument();
  });
});
