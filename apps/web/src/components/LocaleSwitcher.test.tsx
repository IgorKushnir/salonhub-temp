import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import en from '@salonhub/internationalization/messages/en.json';
import { LocaleSwitcher } from './LocaleSwitcher';

const search = vi.hoisted(() => ({ value: '' }));
vi.mock('next/navigation', () => ({
  useParams: () => ({}),
  usePathname: () => '/en',
  useSearchParams: () => new URLSearchParams(search.value),
}));
vi.mock('@/i18n/navigation', () => ({
  usePathname: () => '/',
  Link: ({
    children,
    locale,
    href,
    ...rest
  }: {
    children: React.ReactNode;
    locale: string;
    href: { query?: Record<string, string> };
  }) => (
    <a {...rest} data-locale={locale} href={`/${locale}?${new URLSearchParams(href.query)}`}>
      {children}
    </a>
  ),
}));

beforeEach(() => {
  search.value = '';
});

/** Renders the switcher and opens its list. */
async function open() {
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <LocaleSwitcher />
    </NextIntlClientProvider>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Language: English' }));
}

describe('LocaleSwitcher', () => {
  it('keeps the page to return to after sign-in', async () => {
    search.value = 'redirect=%2Fen%2Finvite%2Ftoken';
    await open();
    expect(screen.getByRole('menuitem', { name: 'Українська' })).toHaveAttribute(
      'href',
      '/ua?redirect=%2Fen%2Finvite%2Ftoken',
    );
  });

  it('keeps a search and its filters', async () => {
    search.value = 'q=gel&sort=new&page=2';
    await open();
    expect(screen.getByRole('menuitem', { name: 'Українська' })).toHaveAttribute(
      'href',
      '/ua?q=gel&sort=new&page=2',
    );
  });

  it('shows the short name and marks the current locale', async () => {
    await open();
    expect(screen.getByRole('button', { name: 'Language: English' })).toHaveTextContent('Eng');
    expect(screen.getByRole('menuitem', { name: 'English' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(screen.getByRole('menuitem', { name: 'Українська' })).toHaveAttribute(
      'data-locale',
      'ua',
    );
  });
});
