import { routing } from '@salonhub/internationalization';
import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { AdminPanel } from '@/components/AdminPanel';

/** The page that accepts an invite is outside: whoever opens it is not an admin yet. */
export default async function PanelLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return <AdminPanel>{children}</AdminPanel>;
}
