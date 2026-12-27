import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '@/test/render';
import { ShareButton } from './ShareButton';

const url = 'https://salonhub.example/ua/biznes/anna';
const writeText = vi.fn();
const setShare = (share: unknown) =>
  Object.defineProperty(navigator, 'share', { value: share, configurable: true });

const choose = async () => {
  const user = userEvent.setup();
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  renderApp(<ShareButton title="Anna" url={url} />);
  await user.click(screen.getByRole('button', { name: 'Share' }));
};

describe('ShareButton', () => {
  beforeEach(() => void writeText.mockReset().mockResolvedValue(undefined));
  afterEach(() => setShare(undefined));

  it('opens the share menu with the name and the address', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setShare(share);
    await choose();
    expect(share).toHaveBeenCalledExactlyOnceWith({ title: 'Anna', url });
    expect(writeText).not.toHaveBeenCalled();
  });

  it('shows nothing when the menu is closed', async () => {
    setShare(vi.fn().mockRejectedValue(new DOMException('x', 'AbortError')));
    await choose();
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('copies the address without a menu and confirms it', async () => {
    await choose();
    expect(await screen.findByRole('status')).toHaveTextContent('The link is copied');
    expect(writeText).toHaveBeenCalledExactlyOnceWith(url);
  });

  it('copies when the menu does not work', async () => {
    setShare(vi.fn().mockRejectedValue(new DOMException('x', 'NotAllowedError')));
    await choose();
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(url));
  });

  it('shows the address when it cannot be copied', async () => {
    writeText.mockRejectedValue(new Error('x'));
    await choose();
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be copied');
    expect(screen.getByRole('textbox')).toHaveValue(url);
  });
});
