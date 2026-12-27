import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storeTokens } from '@/lib/api';
import { answer, answers, business } from '@/test/business';
import { authResult, renderApp } from '@/test/render';
import { findToast } from '@/test/toasts';
import { Discounts } from './Discounts';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

const url = `/businesses/${business.id}/discounts`;
const saved = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'New clients',
    type: 'PERCENT',
    size: 20,
    currency: null,
    position: 0,
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Loyal',
    type: 'FIXED_AMOUNT',
    size: 20000,
    currency: 'UAH',
    position: 1,
  },
];

function open(list: unknown = saved) {
  return renderApp(<Discounts business_id={business.id} />, (api) => {
    answer(api.get, { ...answers(), [url]: list });
    api.put.mockResolvedValue(list);
  });
}

describe('Discounts', () => {
  it('shows the saved discounts in their order, a fixed amount in hryvnia', async () => {
    open();
    expect(await screen.findByDisplayValue('New clients')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Loyal')).toBeInTheDocument();
    expect(screen.getByDisplayValue('200')).toBeInTheDocument();
  });

  it('shows the empty state when there are no discounts', async () => {
    open([]);
    expect(await screen.findByText('No discounts yet')).toBeInTheDocument();
  });

  it('saves the whole list and confirms it', async () => {
    const { api } = open();
    await screen.findByDisplayValue('New clients');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith(url, {
      discounts: [
        { name: 'New clients', type: 'PERCENT', size: 20 },
        { name: 'Loyal', type: 'FIXED_AMOUNT', size: 20000 },
      ],
    });
    expect(await findToast('success')).toHaveTextContent('Changes saved');
  });

  it('shows a failure to load the list with a way to try again', async () => {
    renderApp(<Discounts business_id={business.id} />, (api) => {
      answer(api.get, { ...answers(), [url]: new Error('Network') });
    });
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
