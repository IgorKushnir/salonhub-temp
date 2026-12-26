import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BusinessHours } from '@/components/BusinessHours';
import { BusinessInfo } from '@/components/BusinessInfo';
import { BusinessLocation } from '@/components/BusinessLocation';
import { storeTokens } from '@/lib/api';
import { answer, business } from '@/test/business';
import { authResult, renderApp } from '@/test/render';
import { staffAnswers } from '@/test/staff';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

describe('pages for the owner and managers', () => {
  it.each([
    ['info', BusinessInfo],
    ['location', BusinessLocation],
    ['hours', BusinessHours],
  ])('show an employee that they have no access: %s', async (_, Page) => {
    renderApp(<Page business_id={business.id} />, ({ get }) =>
      answer(get, staffAnswers({ current: { ...business, my_role: 'EMPLOYEE' } })),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('You have no access to this page');
    expect(screen.getByRole('link', { name: business.name })).toHaveAttribute(
      'href',
      `/businesses/${business.id}`,
    );
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  });
});
