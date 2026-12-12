import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import en from '@salonhub/internationalization/messages/en.json';
import { LocaleSwitcher } from './LocaleSwitcher';

vi.mock('next/navigation', () => ({ useParams: () => ({}), usePathname: () => '/en' }));
vi.mock('@/i18n/navigation', () => ({
  usePathname: () => '/',
  Link: ({ children, locale, ...rest }: { children: React.ReactNode; locale: string }) => (
    <a data-locale={locale} href={`/${locale}`} {...rest}>
      {children}
    </a>
  ),
}));

describe('LocaleSwitcher', () => {
  it('renders a link per locale and marks the current one', () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <LocaleSwitcher />
      </NextIntlClientProvider>,
    );
    expect(screen.getByRole('link', { name: 'English' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('link', { name: 'Українська' })).toHaveAttribute('data-locale', 'ua');
  });
});
