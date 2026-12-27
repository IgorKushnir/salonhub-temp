import type { CatalogSuggestion } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storeTokens } from '@/lib/api';
import { answer, business } from '@/test/business';
import { authResult, renderApp } from '@/test/render';
import { french, haircut, laser, linked, staffAnswers } from '@/test/staff';
import { ProcedureList } from './ProcedureList';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

const url = `/businesses/${business.id}`;
const render = (values: Record<string, unknown> = {}) =>
  renderApp(<ProcedureList business_id={business.id} />, ({ get }) =>
    answer(get, { ...staffAnswers(), ...values }),
  );
const headings = () => screen.getAllByRole('heading').map((heading) => heading.textContent);
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const choose = async (filter: string, option: string) => {
  await press(filter);
  await userEvent.click(screen.getByRole('option', { name: option }));
};

describe('ProcedureList', () => {
  it('groups the procedures and shows duration, price and status', async () => {
    render();
    const card = await screen.findByRole('link', { name: /Французький манікюр/ });
    expect(card).toHaveTextContent('1 hour · from 1000.00 UAH');
    expect(card).not.toHaveTextContent('Inactive');
    expect(card).toHaveAttribute('href', `${url}/procedures/${french.id}`);
    expect(screen.getByRole('link', { name: /Haircut/ })).toHaveTextContent(
      '1 hour 35 min · Free · Inactive',
    );
    expect(headings()).toEqual(['Nail services', 'Manicure', 'Hair', 'Haircuts']);
    expect(screen.getByRole('link', { name: 'Create a procedure' })).toHaveAttribute(
      'href',
      `${url}/procedures/new`,
    );
  });

  it('searches by name whatever the letter case', async () => {
    render();
    await userEvent.type(await screen.findByLabelText('Search by name'), ' французький');
    expect(screen.getByText('Французький манікюр')).toBeVisible();
    expect(headings()).toEqual(['Nail services', 'Manicure']);
  });

  it('filters by the categories in use', async () => {
    render({ [`${url}/procedures`]: [haircut] });
    await screen.findByText('Haircut');
    await press('Category');
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'All categories',
      'Hair',
    ]);
  });

  it('combines the filter with the search and clears both', async () => {
    render();
    await screen.findByText('Haircut');
    await choose('Category', 'Hair');
    expect(headings()).toEqual(['Hair', 'Haircuts']);
    await userEvent.type(screen.getByLabelText('Search by name'), 'французький');
    expect(screen.getByText('Nothing found')).toBeVisible();
    await press('Clear the search');
    expect(headings()).toHaveLength(4);
    expect(screen.getByLabelText('Search by name')).toHaveValue('');
  });

  it('offers to create the first one', async () => {
    render({ [`${url}/procedures`]: [] });
    expect(await screen.findByText(/no procedures yet/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Create the first procedure' })).toBeVisible();
  });

  it('offers to load the list again', async () => {
    const { api } = render({ [`${url}/procedures`]: new ApiError('Network Error') });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the data');
    answer(api.get, staffAnswers());
    await press('Try again');
    expect(await screen.findByText('Haircut')).toBeVisible();
  });

  it.each([
    ['PENDING', '“Японський манікюр” is waiting for approval'],
    ['REJECTED', '“Японський манікюр” was rejected. Choose a group'],
  ] as const)(
    'marks a procedure with a %s suggestion under its real group',
    async (status, text) => {
      render({ [`${url}/procedures`]: [linked(status, 'No'), haircut] });
      const card = await screen.findByRole('link', { name: /Французький манікюр/ });
      expect(card).toHaveTextContent(text);
      expect(card).toHaveAttribute('href', `${url}/procedures/${french.id}`);
      expect(headings()).toEqual(['Nail services', 'Other', 'Hair', 'Haircuts']);
      expect(screen.getByRole('link', { name: /Haircut/ })).not.toHaveTextContent('“');
    },
  );

  it('is read-only for an employee', async () => {
    const { api } = render({ [url]: { ...business, my_role: 'EMPLOYEE' } });
    expect(await screen.findByText('Haircut')).toBeVisible();
    // Only the way back is left.
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([business.name]);
    expect(api.get).not.toHaveBeenCalledWith(`${url}/catalog-suggestions`);
  });
});

describe('suggestions on the procedures page', () => {
  const pending = laser;
  const show = (...suggestions: Partial<CatalogSuggestion>[]) =>
    render({
      [`${url}/catalog-suggestions`]: suggestions.map((changes, i) => ({
        ...pending,
        id: String(i),
        ...changes,
      })),
    });

  it('shows the answers', async () => {
    show(
      {},
      { status: 'APPROVED', result: { category: french.category, group: french.group } },
      {
        kind: 'CATEGORY',
        category: null,
        status: 'APPROVED',
        result: { category: haircut.category, group: null },
      },
      { status: 'REJECTED', reason: 'Use Manicure' },
    );
    await screen.findByRole('heading', { name: 'Suggestions for the catalog' });
    const items = screen
      .getAllByText('Японський манікюр')
      .map((title) => title.closest('li')!.textContent);
    expect(items[0]).toContain('Group in “Nail services”');
    expect(items[0]).toContain('Waiting for an answer');
    expect(items[1]).toContain('In the catalog: the group “Manicure” in “Nail services”');
    expect(items[2]).toContain('In the catalog: the category “Hair”');
    expect(items[3]).toContain('Reason: Use Manicure');
  });

  it('has no section without suggestions, and one also without procedures', async () => {
    const { api } = render();
    await screen.findByText('Haircut');
    expect(api.get).toHaveBeenCalledWith(`${url}/catalog-suggestions`);
    expect(screen.queryByText('Suggestions for the catalog')).not.toBeInTheDocument();
  });

  it('offers to load them again', async () => {
    const { api } = render({ [`${url}/catalog-suggestions`]: new ApiError('Network Error') });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the suggestions');
    expect(await screen.findByText('Haircut')).toBeVisible();
    answer(api.get, { ...staffAnswers(), [`${url}/catalog-suggestions`]: [pending] });
    await press('Try again');
    expect(await screen.findByText('Японський манікюр')).toBeVisible();
  });
});
