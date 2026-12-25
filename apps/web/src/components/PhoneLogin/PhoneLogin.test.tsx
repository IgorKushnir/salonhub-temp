import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTokens, refreshTokenStore, tokenStore } from '@/lib/api';
import { renderApp } from '@/test/render';
import { PhoneLogin } from './PhoneLogin';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));
const search = vi.hoisted(() => ({ value: '' }));
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(search.value) }));

beforeEach(() => clearTokens());

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const notice = () => expect(screen.getByRole('note')).toHaveTextContent('coming soon');

describe('PhoneLogin', () => {
  it('needs a complete number', async () => {
    renderApp(<PhoneLogin />);
    notice();
    await userEvent.type(screen.getByLabelText('Phone'), '050123');
    await press('Get code');
    expect(await screen.findByText('Enter the full phone number')).toBeInTheDocument();
    expect(screen.queryByLabelText('Code from the SMS')).not.toBeInTheDocument();
  });

  it('goes through both steps without a request or a session', async () => {
    const { api } = renderApp(<PhoneLogin />);
    await userEvent.type(screen.getByLabelText('Phone'), '0501234567');
    await press('Get code');
    expect(await screen.findByText('Your number: +380501234567')).toBeInTheDocument();
    notice();
    expect(screen.getByRole('button', { name: 'Send again' })).toBeDisabled();

    await userEvent.type(screen.getByLabelText('Code from the SMS'), '123');
    await press('Log in');
    expect(await screen.findByText('Enter all 6 digits')).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('Code from the SMS'));
    await userEvent.click(screen.getByLabelText('Code from the SMS'));
    await userEvent.paste('123456');
    await press('Log in');
    expect(await screen.findByRole('alert')).toHaveTextContent('not available yet');

    for (const method of Object.values(api)) expect(method).not.toHaveBeenCalled();
    expect([tokenStore.get(), refreshTokenStore.get()]).toEqual([null, null]);
  });

  it('keeps the number when it is changed', async () => {
    renderApp(<PhoneLogin />);
    await userEvent.type(screen.getByLabelText('Phone'), '0501234567');
    await press('Get code');
    await screen.findByLabelText('Code from the SMS');
    await press('Change number');
    expect(screen.getByLabelText('Phone')).toHaveValue('+38 (050) 123 45 67');
  });
});
