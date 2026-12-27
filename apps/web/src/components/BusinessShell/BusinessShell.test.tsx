import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storeTokens } from '@/lib/api';
import { answer, business } from '@/test/business';
import { usePathname } from '@/test/navigation';
import { authResult, renderApp } from '@/test/render';
import { BusinessShell } from './BusinessShell';

vi.mock('@/i18n/navigation', () => import('@/test/navigation'));

beforeEach(() => {
  vi.clearAllMocks();
  storeTokens(authResult.tokens);
});

const url = `/businesses/${business.id}`;
const open = (my_role: string) =>
  renderApp(
    <BusinessShell business_id={business.id}>
      <p>Content</p>
    </BusinessShell>,
    ({ get }) => answer(get, { [url]: { ...business, my_role } }),
  );
const hrefs = () => screen.getAllByRole('link').map((link) => link.getAttribute('href'));

describe('BusinessShell', () => {
  it('leads the owner to every section and marks the open one', async () => {
    usePathname.mockReturnValue('/businesses/[business_id]/clients/new');
    open('OWNER');
    expect(await screen.findByRole('link', { name: 'Clients' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(hrefs()).toEqual(
      ['', '/calendar', '/appointments', '/clients', '/reviews', '/statistics'].map(
        (path) => `${url}${path}`,
      ),
    );
  });

  it('offers an employee only what they may open', async () => {
    usePathname.mockReturnValue('/businesses/[business_id]/employees');
    open('EMPLOYEE');
    expect(await screen.findByRole('link', { name: 'Profile' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(hrefs()).toEqual([url, `${url}/calendar`, `${url}/appointments`]);
  });
});
