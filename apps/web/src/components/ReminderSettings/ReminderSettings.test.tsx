import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storeTokens } from '@/lib/api';
import { answer, answers, business } from '@/test/business';
import { authResult, renderApp } from '@/test/render';
import { ReminderSettings } from './ReminderSettings';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

type Saved = { offsets: number[]; channels: string[]; copy_to_roles: string[] };
const off: Saved = { offsets: [], channels: [], copy_to_roles: [] };

async function open(saved: Saved = off, available: string[] = ['SMS']) {
  const app = renderApp(<ReminderSettings business_id={business.id} />, ({ get, put }) => {
    answer(get, {
      ...answers(),
      [`/businesses/${business.id}/reminder-settings`]: saved,
      [`/businesses/${business.id}/reminder-channels`]: available,
    });
    put.mockImplementation((_: string, input: object) => Promise.resolve(input));
  });
  await screen.findByRole('switch', { name: 'Visit reminders' });
  return app;
}

const save = () => userEvent.click(screen.getByRole('button', { name: 'Save' }));

describe('ReminderSettings', () => {
  it('starts switched off for a new business', async () => {
    await open();
    expect(screen.getByRole('switch', { name: 'Visit reminders' })).not.toBeChecked();
    expect(screen.queryByRole('checkbox', { name: 'SMS' })).toBeNull();
  });

  it('adds a reminder 4 hours before when switched on', async () => {
    await open();
    await userEvent.click(screen.getByRole('switch', { name: 'Visit reminders' }));
    expect(screen.getByRole('spinbutton', { name: 'Send' })).toHaveValue(4);
  });

  it('saves the saved reminders in minutes, with channels and team copies', async () => {
    const { api } = await open(
      { offsets: [1440, 120], channels: ['SMS'], copy_to_roles: ['OWNER'] },
      ['SMS'],
    );
    await save();
    expect(api.put).toHaveBeenCalledExactlyOnceWith(
      `/businesses/${business.id}/reminder-settings`,
      {
        offsets: [1440, 120],
        channels: ['SMS'],
        copy_to_roles: ['OWNER'],
      },
    );
  });

  it('shows the email channel as unavailable while no provider is set', async () => {
    await open({ offsets: [120], channels: ['SMS'], copy_to_roles: [] }, ['SMS']);
    expect(screen.getByRole('checkbox', { name: 'Email' })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'SMS' })).toBeEnabled();
  });

  it('asks for a channel when reminders are on and none is ticked', async () => {
    const { api } = await open();
    await userEvent.click(screen.getByRole('switch', { name: 'Visit reminders' }));
    await save();
    expect(api.put).not.toHaveBeenCalled();
    expect(await screen.findByText('Choose at least one channel')).toBeInTheDocument();
  });
});
