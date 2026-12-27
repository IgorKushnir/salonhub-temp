import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTokens, storeTokens } from '@/lib/api';
import { minimalBusiness } from '@/test/market';
import { router } from '@/test/navigation';
import { appTree, authResult, renderApp } from '@/test/render';
import { findToast, toasts } from '@/test/toasts';
import { FavoriteButton } from './FavoriteButton';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

const { id } = minimalBusiness;
const button = <FavoriteButton business_id={id} />;
const heart = () => screen.getByRole('button', { name: 'Saved to favorites' });
const isSaved = (saved: boolean) =>
  waitFor(() => {
    expect(heart()).toHaveAttribute('aria-pressed', String(saved));
    expect(heart()).toBeEnabled();
  });
const open = (is_favorite: boolean) =>
  renderApp(button, ({ get, put, delete: remove }) => {
    get.mockResolvedValue({ is_favorite });
    put.mockResolvedValue('');
    remove.mockResolvedValue('');
  });

describe('FavoriteButton', () => {
  beforeEach(() => {
    router.push.mockClear();
    storeTokens(authResult.tokens);
  });

  it('tells its state, saves and removes', async () => {
    const { api } = open(false);
    await isSaved(false);
    expect(api.get).toHaveBeenCalledWith(`/favorites/${id}`);
    await userEvent.click(heart());
    await isSaved(true);
    expect(api.put).toHaveBeenCalledExactlyOnceWith(`/favorites/${id}`);
    await userEvent.click(heart());
    await isSaved(false);
    expect(api.delete).toHaveBeenCalledExactlyOnceWith(`/favorites/${id}`);
    await waitFor(() =>
      expect(toasts('success')).toEqual(['Added to favorites', 'Removed from favorites']),
    );
  });

  it('is filled before the API answers', async () => {
    const { api } = open(false);
    await isSaved(false);
    api.put.mockReturnValue(new Promise(() => {}));
    await userEvent.click(heart());
    await waitFor(() => expect(heart()).toHaveAttribute('aria-pressed', 'true'));
  });

  it('returns to the earlier state after a failure and says so', async () => {
    const { api } = open(true);
    await isSaved(true);
    api.delete.mockRejectedValue(new Error('x'));
    await userEvent.click(heart());
    expect(await findToast('error')).toHaveTextContent('Something went wrong');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await isSaved(true);
  });

  it('sends a visitor to login and back to this page', async () => {
    clearTokens();
    window.history.replaceState(null, '', '/en/business/anna');
    const { api } = open(true);
    expect(heart()).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(heart());
    expect(router.push).toHaveBeenCalledExactlyOnceWith({
      pathname: '/login',
      query: { redirect: '/en/business/anna' },
    });
    expect(api.get).not.toHaveBeenCalled();
    expect(api.put).not.toHaveBeenCalled();
  });

  it('is empty after logout', async () => {
    open(true);
    await isSaved(true);
    act(() => clearTokens());
    await isSaved(false);
  });

  it('has no state in the HTML of the server', () => {
    expect(renderToString(appTree(button))).toContain('aria-pressed="false"');
  });
});
