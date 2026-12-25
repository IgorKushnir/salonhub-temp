import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppleSignInButton } from './AppleSignInButton';

vi.mock('../../utils/script', () => ({ loadScript: vi.fn().mockResolvedValue(undefined) }));

const init = vi.fn();
const signIn = vi.fn();
const onToken = vi.fn();
const onError = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  window.AppleID = { auth: { init, signIn } };
});

const press = async () => {
  render(
    <AppleSignInButton
      clientId="id"
      redirectUri="https://example.com"
      label="Sign in with Apple"
      onToken={onToken}
      onError={onError}
    />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Sign in with Apple' }));
  await waitFor(() => expect(signIn).toHaveBeenCalledOnce());
};

describe('AppleSignInButton', () => {
  it('passes the token and the name on', async () => {
    signIn.mockResolvedValue({
      authorization: { id_token: 'token' },
      user: { name: { firstName: 'Ira', lastName: '' } },
    });
    await press();
    expect(init).toHaveBeenCalledWith(
      expect.objectContaining({ clientId: 'id', usePopup: true, scope: 'name email' }),
    );
    expect(onToken).toHaveBeenCalledWith('token', { first_name: 'Ira', last_name: undefined });
  });

  it('stays silent when the window is closed', async () => {
    signIn.mockRejectedValue({ error: 'popup_closed_by_user' });
    await press();
    expect(onError).not.toHaveBeenCalled();
    expect(onToken).not.toHaveBeenCalled();
  });

  it('reports other failures', async () => {
    signIn.mockRejectedValue({ error: 'invalid_client' });
    await press();
    await waitFor(() => expect(onError).toHaveBeenCalledOnce());
  });
});
