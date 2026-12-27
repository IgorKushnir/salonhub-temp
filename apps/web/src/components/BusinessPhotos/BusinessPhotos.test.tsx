import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { image } from '@/test/market';
import { renderApp } from '@/test/render';
import { BusinessPhotos } from './BusinessPhotos';

const photos = (count: number) =>
  Array.from({ length: count }, (_, index) => image(index + 1, index ? 'GALLERY' : 'COVER'));
const visible = () =>
  screen
    .queryAllByRole('button', { name: /Enlarge photo/ })
    .map((button) => button.querySelector('img')?.getAttribute('src'));
const all = () => screen.queryByRole('button', { name: /View all photos/ });

describe('BusinessPhotos', () => {
  beforeEach(() => vi.stubEnv('NEXT_PUBLIC_MEDIA_URL', 'https://media.example'));
  afterEach(() => vi.unstubAllEnvs());

  it('shows three of many, and all of them on request', async () => {
    renderApp(<BusinessPhotos name="Anna" photos={photos(10)} />);
    expect(visible()).toEqual([1, 2, 3].map((number) => `https://media.example/${number}.webp`));
    await userEvent.click(all()!);
    expect(screen.getByRole('img', { name: 'Anna: 1 of 10' })).toBeVisible();
  });

  it('opens the chosen one', async () => {
    renderApp(<BusinessPhotos name="Anna" photos={photos(3)} />);
    expect(all()).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Enlarge photo 2' }));
    expect(screen.getByRole('img', { name: 'Anna: 2 of 3' })).toBeVisible();
  });

  it('shows the first letter without photos', () => {
    renderApp(<BusinessPhotos name="Anna" photos={[]} />);
    expect(screen.getByText('A')).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('cannot open photos that have no address', () => {
    vi.stubEnv('NEXT_PUBLIC_MEDIA_URL', '');
    renderApp(<BusinessPhotos name="Anna" photos={photos(5)} />);
    expect(screen.getByText('A')).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
