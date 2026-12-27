import { ApiError } from '@salonhub/shared/api';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderApp } from '@/test/render';
import { InviteFailed } from './InviteFailed';

const render = (error: ApiError) => {
  const onRetry = vi.fn();
  renderApp(<InviteFailed error={error} notValid="Ask for a new link" onRetry={onRetry} />);
  return onRetry;
};

describe('InviteFailed', () => {
  it('offers no retry for a link that is not valid', () => {
    render(new ApiError('x', { status: 409, code: 'INVITE_NOT_VALID' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Ask for a new link');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it.each([
    [new ApiError('Network Error'), 'Could not load the data'],
    [new ApiError('x', { status: 429, code: 'TOO_MANY_REQUESTS' }), 'Too many attempts'],
  ])('offers to try again after %s', async (error, text) => {
    const onRetry = render(error);
    expect(screen.getByRole('alert')).toHaveTextContent(text);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
