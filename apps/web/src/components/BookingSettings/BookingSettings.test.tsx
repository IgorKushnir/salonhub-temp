import { ApiError } from '@salonhub/shared/api';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storeTokens } from '@/lib/api';
import { answer, answers, business } from '@/test/business';
import { authResult, renderApp } from '@/test/render';
import { findToast } from '@/test/toasts';
import { BookingSettings } from './BookingSettings';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

async function open(limits: Partial<typeof business> = {}) {
  const current = { ...business, ...limits };
  const app = renderApp(<BookingSettings business_id={business.id} />, ({ get, patch }) => {
    answer(get, answers(current));
    patch.mockImplementation((_: string, input: object) =>
      Promise.resolve({ ...current, ...input }),
    );
  });
  await screen.findByRole('button', { name: 'Save' });
  return app;
}
const radio = (name: string) => screen.getByRole('radio', { name });
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save' }));
const chooseOther = async (name: string) => {
  await userEvent.click(radio('Other'));
  await userEvent.click(screen.getByRole('button', { name: 'Time before a visit' }));
  await userEvent.click(screen.getByRole('option', { name }));
};

describe('BookingSettings', () => {
  it('shows the limits of a new business and whom they are for', async () => {
    await open();
    expect(radio('1 hour')).toBeChecked();
    expect(radio('Up to 2 months')).toBeChecked();
    expect(screen.getByRole('note')).toHaveTextContent('for clients who book online');
    expect(screen.getByRole('note')).toHaveTextContent('Your team can record a visit at any free');
  });

  it('does not say that the settings of a waiting business need an approval', async () => {
    await open({ status: 'PENDING_REVIEW' });
    await userEvent.click(radio('3 hours'));
    await save();
    expect(await findToast('success')).toHaveTextContent(/^Changes saved$/);
  });

  it.each([
    ['1 hour', 60],
    ['3 hours', 180],
    ['6 hours', 360],
  ])('sends %s as %i minutes', async (name, minutes) => {
    const { api } = await open();
    await userEvent.click(radio(name));
    await save();
    expect(api.patch).toHaveBeenCalledExactlyOnceWith(`/businesses/${business.id}`, {
      booking_min_lead_minutes: minutes,
      booking_max_horizon_days: 60,
    });
    expect(await findToast('success')).toHaveTextContent('Changes saved');
    expect(radio(name)).toBeChecked();
  });

  it.each([
    ['No limit', 0],
    ['15 min', 15],
    ['30 min', 30],
    ['2 hours', 120],
    ['4 hours', 240],
    ['5 hours', 300],
    ['8 hours', 480],
    ['12 hours', 720],
    ['1 day', 1440],
    ['2 days', 2880],
    ['3 days', 4320],
  ])('sends the other time %s as %i minutes', async (name, minutes) => {
    const { api } = await open();
    await chooseOther(name);
    await save();
    expect(api.patch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ booking_min_lead_minutes: minutes }),
    );
  });

  it.each([
    ['Up to 1 month', 30],
    ['Up to 2 months', 60],
    ['Up to 3 months', 90],
    ['Up to half a year', 180],
    ['Up to a year', 365],
  ])('sends %s as %i days', async (name, days) => {
    const { api } = await open();
    await userEvent.click(radio(name));
    await save();
    expect(api.patch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ booking_max_horizon_days: days }),
    );
  });

  it('needs a choice after "other"', async () => {
    const { api } = await open();
    await userEvent.click(radio('Other'));
    await save();
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a time');
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('keeps stored values that are not among the options', async () => {
    const { api } = await open({ booking_min_lead_minutes: 100, booking_max_horizon_days: 45 });
    expect(radio('Other')).toBeChecked();
    expect(screen.getByRole('button', { name: 'Time before a visit' })).toHaveTextContent(
      '1 hour 40 min',
    );
    expect(radio('Up to 45 days')).toBeChecked();
    await save();
    expect(api.patch).toHaveBeenCalledWith(expect.any(String), {
      booking_min_lead_minutes: 100,
      booking_max_horizon_days: 45,
    });
  });

  it('keeps the choice after a failure', async () => {
    const { api } = await open();
    api.patch.mockRejectedValue(new ApiError('Network Error'));
    await userEvent.click(radio('6 hours'));
    await save();
    expect(await findToast('error')).toHaveTextContent('Something went wrong');
    // Nothing is left in the page itself.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(radio('6 hours')).toBeChecked();
  });
});
