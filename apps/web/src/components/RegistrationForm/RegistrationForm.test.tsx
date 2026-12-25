import { ApiError } from '@salonhub/shared/api';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTokens, tokenStore } from '@/lib/api';
import { router } from '@/test/navigation';
import { authResult, renderApp } from '@/test/render';
import { RegistrationForm } from './RegistrationForm';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));
const search = vi.hoisted(() => ({ value: '' }));
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(search.value) }));

beforeEach(() => {
  vi.clearAllMocks();
  clearTokens();
});

const values = {
  'First name': 'Anna',
  'Last name': 'Koval',
  Phone: '0501234567',
  Email: 'anna@example.com',
  Password: 'password1',
  'Repeat password': 'password1',
};
const fill = async (changes: Record<string, string> = {}) => {
  for (const [label, value] of Object.entries({ ...values, ...changes })) {
    if (value) await userEvent.type(screen.getByLabelText(label), value);
  }
};
const submit = () => userEvent.click(screen.getByRole('button', { name: 'Register' }));
const sent = {
  first_name: 'Anna',
  last_name: 'Koval',
  phone: '+380501234567',
  email: 'anna@example.com',
  password: 'password1',
  news_subscribed: false,
  locale: 'en',
};

describe('RegistrationForm', () => {
  it('registers and signs in', async () => {
    const { api } = renderApp(<RegistrationForm />);
    api.post.mockResolvedValue(authResult);
    await fill({ 'Birthday (optional)': '04051990' });
    await userEvent.click(screen.getByRole('checkbox'));
    await submit();
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect(api.post).toHaveBeenCalledWith('/users', {
      ...sent,
      birthday: '1990-05-04',
      news_subscribed: true,
    });
    expect(tokenStore.get()).toBe('access');
  });

  it('leaves the birthday and the consent out by default', async () => {
    const { api } = renderApp(<RegistrationForm />);
    api.post.mockResolvedValue(authResult);
    await fill();
    await submit();
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/users', sent));
  });

  it.each([
    ['Repeat password', 'password2', 'The passwords do not match'],
    ['Phone', '050123', 'Enter the full phone number'],
    ['Birthday (optional)', '0405', 'Enter a real date in the past'],
    ['Password', 'short', 'Use 8 to 128 characters'],
  ])('shows the error at the field %s', async (label, value, message) => {
    const { api } = renderApp(<RegistrationForm />);
    await fill({ [label]: value });
    await submit();
    await waitFor(() => expect(screen.getByLabelText(label)).toHaveAccessibleDescription(message));
    expect(api.post).not.toHaveBeenCalled();
  });

  it('accepts an unfinished birthday after it was cleared', async () => {
    const { api } = renderApp(<RegistrationForm />);
    api.post.mockResolvedValue(authResult);
    await fill({ 'Birthday (optional)': '0405' });
    await userEvent.clear(screen.getByLabelText('Birthday (optional)'));
    await submit();
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/users', sent));
  });

  it('says which contact is taken and keeps the other values', async () => {
    const { api } = renderApp(<RegistrationForm />);
    api.post.mockRejectedValue(new ApiError('x', { status: 409, code: 'EMAIL_TAKEN' }));
    await fill();
    await submit();
    await waitFor(() =>
      expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
        'This email already has an account',
      ),
    );
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.getByLabelText('First name')).toHaveValue('Anna');
    expect(tokenStore.get()).toBeNull();
  });

  it('links to login and does not mention Makeup', () => {
    renderApp(<RegistrationForm />);
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
    expect(document.body.textContent).not.toMatch(/makeup/i);
  });
});
