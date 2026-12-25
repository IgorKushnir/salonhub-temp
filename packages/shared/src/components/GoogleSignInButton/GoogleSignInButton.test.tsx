import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadScript } from '../../utils/script';
import { GOOGLE_SCRIPT, GoogleSignInButton } from './GoogleSignInButton';

vi.mock('../../utils/script', () => ({ loadScript: vi.fn() }));

const initialize = vi.fn();
const renderButton = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  window.google = { accounts: { id: { initialize, renderButton } } };
});

describe('GoogleSignInButton', () => {
  it('lets Google render its button and passes the token on', async () => {
    vi.mocked(loadScript).mockResolvedValue();
    const onToken = vi.fn();
    render(<GoogleSignInButton clientId="id" locale="uk" onToken={onToken} />);
    await waitFor(() => expect(renderButton).toHaveBeenCalledOnce());
    expect(loadScript).toHaveBeenCalledWith(GOOGLE_SCRIPT);
    expect(renderButton).toHaveBeenCalledWith(
      screen.getByTestId('google-sign-in'),
      expect.objectContaining({ type: 'icon', locale: 'uk' }),
    );
    const options = initialize.mock.calls[0]![0];
    expect(options.client_id).toBe('id');
    options.callback({ credential: 'token' });
    expect(onToken).toHaveBeenCalledWith('token');
  });

  it('reports a script that cannot be loaded', async () => {
    vi.mocked(loadScript).mockRejectedValue(new Error('blocked'));
    const onError = vi.fn();
    render(<GoogleSignInButton clientId="id" locale="en" onToken={vi.fn()} onError={onError} />);
    await waitFor(() => expect(onError).toHaveBeenCalledOnce());
  });
});
