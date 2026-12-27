import { routing, type Locale } from '@salonhub/internationalization';
import { localizeName } from '@salonhub/shared';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound, permanentRedirect } from 'next/navigation';
import { BusinessPage } from '@/components/BusinessPage';
import { getPathname } from '@/i18n/navigation';
import { loadBusiness, loadReviews } from '@/lib/public-business';
import { localizedAlternates, siteUrl } from '@/lib/seo';

// A business that was hidden must be gone at once.
export const dynamic = 'force-dynamic';

const MAX_DESCRIPTION = 160;
const hrefOf = (slug: string) => ({ pathname: '/business/[slug]' as const, params: { slug } });
const pathOf = (locale: Locale, slug: string) => getPathname({ locale, href: hrefOf(slug) });

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/business/[slug]'>): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const [t, business] = await Promise.all([
    getTranslations({ locale, namespace: 'public_business' }),
    loadBusiness(slug),
  ]);
  const values = {
    name: business.name,
    category: localizeName(business.category.name, locale),
    city: localizeName(business.location.city.name, locale),
  };
  const own = business.description?.replace(/\s+/g, ' ').trim();
  return {
    title: t('meta_title', values),
    description: own
      ? own.length > MAX_DESCRIPTION
        ? `${own.slice(0, MAX_DESCRIPTION - 1).trimEnd()}…`
        : own
      : t('meta_description', values),
    alternates: localizedAlternates(locale, hrefOf(business.slug)),
  };
}

export default async function Page({ params }: PageProps<'/[locale]/business/[slug]'>) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const [business, reviews] = await Promise.all([loadBusiness(slug), loadReviews(slug)]);
  // An earlier address of the business.
  if (business.slug !== slug) permanentRedirect(pathOf(locale, business.slug));
  return (
    <BusinessPage
      business={business}
      reviews={reviews}
      url={`${siteUrl}${pathOf(locale, business.slug)}`}
    />
  );
}
