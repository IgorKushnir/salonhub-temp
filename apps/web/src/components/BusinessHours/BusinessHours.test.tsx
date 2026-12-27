import { ApiError } from '@salonhub/shared/api';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storeTokens } from '@/lib/api';
import { answer, answers, business, workingHour } from '@/test/business';
import { authResult, renderApp } from '@/test/render';
import { findToast } from '@/test/toasts';
import { BusinessHours } from './BusinessHours';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const week = [1, 2, 3, 4, 5].map((weekday) => workingHour(weekday));
const open = async (working_hours = week) => {
  const app = renderApp(<BusinessHours business_id={business.id} />, ({ get }) =>
    answer(get, answers({ ...business, working_hours })),
  );
  await screen.findByRole('checkbox', { name: 'Monday' });
  return app;
};
const day = (name: string) => screen.getByRole('checkbox', { name });
const closed = (weekday: number) => ({
  weekday,
  opens_at: null,
  closes_at: null,
  is_closed: true,
});

describe('BusinessHours', () => {
  it('suggests a week that is stored only on save', async () => {
    const { api } = await open([]);
    expect(screen.getByRole('note')).toHaveTextContent('These are suggested hours');
    expect(screen.getAllByRole('checkbox').map((box) => (box as HTMLInputElement).checked)).toEqual(
      [true, true, true, true, true, false, false],
    );
    expect(screen.getByLabelText('Monday: opens at')).toHaveValue('09:00');
    expect(screen.getByLabelText('Friday: closes at')).toHaveValue('19:00');
    expect(api.put).not.toHaveBeenCalled();
  });

  it('closes a day and confirms', async () => {
    const { api } = await open();
    const saved = [...week.slice(0, 4), workingHour(5, null, null)];
    api.put.mockResolvedValue(saved);
    await userEvent.click(day('Friday'));
    await press('Save');
    expect(await findToast('success')).toHaveTextContent('Changes saved');
    expect(api.put).toHaveBeenCalledWith(`/businesses/${business.id}/working-hours`, {
      days: [
        ...[1, 2, 3, 4].map((weekday) => ({
          weekday,
          opens_at: '09:00',
          closes_at: '19:00',
          is_closed: false,
        })),
        closed(5),
        closed(6),
        closed(7),
      ],
    });
    expect(day('Friday')).not.toBeChecked();
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('shows inverted hours at their day and sends nothing', async () => {
    const { api } = await open();
    await userEvent.selectOptions(screen.getByLabelText('Tuesday: opens at'), '18:00');
    await userEvent.selectOptions(screen.getByLabelText('Tuesday: closes at'), '09:00');
    await press('Save');
    expect(await screen.findByRole('alert')).toHaveTextContent('must be later');
    expect(screen.getByLabelText('Tuesday: closes at')).toBeInvalid();
    expect(screen.getByLabelText('Monday: closes at')).not.toBeInvalid();
    expect(api.put).not.toHaveBeenCalled();
    await userEvent.selectOptions(screen.getByLabelText('Tuesday: closes at'), '20:00');
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('moves to the wrong day, and keeps what was changed while saving', async () => {
    const { api } = await open();
    await userEvent.selectOptions(screen.getByLabelText('Tuesday: closes at'), '08:00');
    await press('Save');
    await waitFor(() => expect(screen.getByLabelText('Tuesday: opens at')).toHaveFocus());
    await userEvent.selectOptions(screen.getByLabelText('Tuesday: closes at'), '19:00');

    let finish: (saved: typeof week) => void = () => {};
    api.put.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await press('Save');
    await waitFor(() => expect(api.put).toHaveBeenCalled());
    await userEvent.click(day('Friday'));
    await act(async () => finish(week));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled());
    expect(day('Friday')).not.toBeChecked();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('keeps an unusual time', async () => {
    const { api } = await open([workingHour(1, '09:10')]);
    api.put.mockResolvedValue([workingHour(1, '09:10')]);
    expect(screen.getByLabelText('Monday: opens at')).toHaveValue('09:10');
    // A day that was not saved is closed.
    expect(day('Tuesday')).not.toBeChecked();
    await press('Save');
    await waitFor(() => expect(api.put).toHaveBeenCalled());
    expect(api.put.mock.calls[0]![1]).toMatchObject({
      days: [{ opens_at: '09:10' }, ...[2, 3, 4, 5, 6, 7].map(closed)],
    });
  });

  it('keeps the entered hours when saving fails', async () => {
    const { api } = await open();
    api.put.mockRejectedValue(new ApiError('Network Error'));
    await userEvent.click(day('Monday'));
    await press('Save');
    expect(await findToast('error')).toHaveTextContent('Something went wrong');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(day('Monday')).not.toBeChecked();
  });
});
