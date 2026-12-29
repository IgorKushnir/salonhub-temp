import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTokens, storeTokens } from '@/lib/api';
import { authResult, renderApp } from '@/test/render';
import { BusinessShortcut } from './BusinessShortcut';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => storeTokens(authResult.tokens));

/** The API of a user with these own businesses and these where they work. */
const render = (own: string[], working: string[] = [], total = own.length) =>
  renderApp(<BusinessShortcut />, ({ get }) =>
    get.mockImplementation((url: string) => {
      const records = (names: string[]) => names.map((name) => ({ id: name, name }));
      return Promise.resolve(
        url === '/businesses/working'
          ? records(working)
          : { items: records(own), total, page: 1, page_size: Math.max(own.length, 1) },
      );
    }),
  );

describe('BusinessShortcut', () => {
  it('offers to add a business to a visitor and to a user without one', async () => {
    clearTokens();
    const { api } = renderApp(<BusinessShortcut />);
    expect(screen.getByRole('link', { name: 'Add a business' })).toHaveAttribute(
      'href',
      '/for-business',
    );
    expect(api.get).not.toHaveBeenCalled();
  });

  it('offers the form to a user without one', async () => {
    render([]);
    expect(await screen.findByRole('link', { name: 'Add a business' })).toHaveAttribute(
      'href',
      '/businesses/new',
    );
  });

  it.each([
    ['their own', ['Rosso'], []],
    ['the one where they work', [], ['Rosso']],
  ])('leads straight to %s business', async (_, own, working) => {
    render(own, working);
    expect(await screen.findByRole('link', { name: 'Rosso' })).toHaveAttribute(
      'href',
      '/businesses/Rosso',
    );
    expect(screen.queryByRole('link', { name: 'Add a business' })).not.toBeInTheDocument();
  });

  it('lets the user choose among several', async () => {
    render(['Rosso'], ['Bianco']);
    await userEvent.click(await screen.findByRole('button', { name: 'My businesses' }));
    expect(screen.getByRole('menuitem', { name: 'Rosso' })).toHaveAttribute(
      'href',
      '/businesses/Rosso',
    );
    expect(screen.getByRole('menuitem', { name: 'Bianco' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'All businesses' })).not.toBeInTheDocument();
  });

  it('leads to the list when there are more than one page', async () => {
    render(['Rosso'], [], 30);
    await userEvent.click(await screen.findByRole('button', { name: 'My businesses' }));
    expect(screen.getByRole('menuitem', { name: 'All businesses' })).toHaveAttribute(
      'href',
      '/businesses',
    );
  });
});
