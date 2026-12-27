import { htmlLang, routing } from '@salonhub/internationalization';
import { publicQueries } from '@salonhub/shared/queries/public';
import type { Metadata } from 'next';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { CategoriesProvider } from '@/components/CategoriesProvider';
import { Providers } from '@/components/Providers';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { load, serverApi } from '@/lib/server-api';
import '../globals.css';

/** Nothing is created at build time, because the build must work without the API. */
export const generateStaticParams = () => [];
// The footer names the categories.
export const revalidate = 300;

export async function generateMetadata({ params }: LayoutProps<'/[locale]'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: 'meta' });
  return { title: t('title'), description: t('description') };
}

export default async function LocaleLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  // Pages such as login must work without them. The public pages load them too and fail then.
  const catalog = await load(publicQueries.catalog(serverApi, locale)).catch(() => []);
  const categories = catalog.map(({ slug, name }) => ({ slug, name }));

  return (
    <html lang={htmlLang[locale]}>
      <body>
        <NextIntlClientProvider>
          <Providers>
            <CategoriesProvider categories={categories}>
              <SiteHeader />
              {children}
              <SiteFooter categories={categories} />
            </CategoriesProvider>
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
