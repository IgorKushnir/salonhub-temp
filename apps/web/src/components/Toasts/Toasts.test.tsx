import en from '@salonhub/internationalization/messages/en.json';
import { TOAST_KEYS } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import type { ToastMeta } from '@salonhub/shared/queries';
import { useMutation } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '@/test/render';
import { findToast, toasts } from '@/test/toasts';

interface SenderProps {
  meta?: ToastMeta;
  error?: unknown;
}

function Sender({ meta, error }: SenderProps) {
  const request = useMutation({
    meta,
    mutationFn: async (input: string) => {
      if (error) throw error;
      return { input };
    },
  });
  return (
    <button type="button" onClick={() => request.mutate('given')}>
      {request.isSuccess || request.isError ? 'done' : 'send'}
    </button>
  );
}

const send = async (props: SenderProps = {}) => {
  renderApp(<Sender {...props} />);
  await userEvent.click(screen.getByRole('button', { name: 'send' }));
  await screen.findByRole('button', { name: 'done' });
};

const refused = (code: string, status = 409) => new ApiError('x', { status, code });

/** The toasts follow in the next task of the event loop. */
const expectNone = async () => {
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect([...toasts('success'), ...toasts('error')]).toEqual([]);
};

describe('the toasts of requests', () => {
  it('says that the changes are saved, unless told otherwise', async () => {
    await send();
    expect(await findToast('success')).toHaveTextContent('Changes saved');
  });

  it('takes the text from the key, which the answer and the input may decide', async () => {
    await send({
      meta: {
        success: (data, input) =>
          (data as { input: string }).input === input ? 'client_deleted' : 'saved',
      },
    });
    expect(await findToast('success')).toHaveTextContent('The client is deleted');
  });

  it('takes a text of the component', async () => {
    await send({ meta: { successMessage: (input) => `Done: ${input as string}` } });
    expect(await findToast('success')).toHaveTextContent('Done: given');
  });

  it('can stay silent about a success', async () => {
    await send({ meta: { success: false } });
    await expectNone();
  });

  it('translates the code of a failure', async () => {
    await send({ error: refused('FORBIDDEN', 403) });
    expect(await findToast('error')).toHaveTextContent('You do not have permission');
    expect(toasts('success')).toEqual([]);
  });

  it('takes the error text of the component, and translates what it leaves out', async () => {
    const errorMessage = (error: unknown) =>
      (error as ApiError).code === 'MINE' ? 'My own words' : undefined;
    await send({ meta: { errorMessage }, error: refused('MINE') });
    expect(await findToast('error')).toHaveTextContent('My own words');
  });

  it('falls back when the component has no text of its own', async () => {
    await send({ meta: { errorMessage: () => undefined }, error: new Error('x') });
    expect(await findToast('error')).toHaveTextContent('Something went wrong');
  });

  it.each<[string, ToastMeta, ApiError]>([
    ['a code shown at a field', { fieldCodes: ['SLUG_TAKEN'] }, refused('SLUG_TAKEN')],
    ['a silent code', { silentCodes: ['CODE_ALREADY_SENT'] }, refused('CODE_ALREADY_SENT')],
    ['a silent status', { silentStatuses: [404] }, refused('NOT_FOUND', 404)],
    ['an error the form shows', { isAtField: () => true }, refused('CLIENT_PHONE_TAKEN')],
  ])('stays silent about %s', async (_, meta, error) => {
    await send({ meta, error });
    await expectNone();
  });

  it('still tells other failures of such a request', async () => {
    await send({
      meta: { fieldCodes: ['SLUG_TAKEN'], silentStatuses: [404], isAtField: () => false },
      error: refused('UNKNOWN_CODE'),
    });
    expect(await findToast('error')).toHaveTextContent('Something went wrong');
  });

  it('tells the outcome also when the sender is gone', async () => {
    let finish: () => void = () => {};
    function Leaving() {
      const [gone, setGone] = useState(false);
      return gone ? null : <Request onSent={() => setGone(true)} />;
    }
    function Request({ onSent }: { onSent: () => void }) {
      const request = useMutation({
        mutationFn: () => new Promise<void>((resolve) => (finish = resolve)),
      });
      return (
        <button
          type="button"
          onClick={() => {
            request.mutate();
            onSent();
          }}
        >
          send
        </button>
      );
    }
    renderApp(<Leaving />);
    await userEvent.click(screen.getByRole('button', { name: 'send' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'send' })).toBeNull());
    finish();
    expect(await findToast('success')).toHaveTextContent('Changes saved');
  });

  it('has an English text for every key', () => {
    for (const key of TOAST_KEYS) expect(en.toast[key], key).toBeTruthy();
  });
});
