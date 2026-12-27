import { type BusinessCard, type CityWithCount, isPopular, localizeName } from '@salonhub/shared';
import { InfoCard, Typography } from '@salonhub/shared/components';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { BusinessCards } from '@/components/BusinessCards';
import type { CategoryLink } from '@/components/CategoriesProvider';
import { CategoryNav } from '@/components/CategoryNav';
import { SearchForm } from '@/components/SearchForm';
import { Link } from '@/i18n/navigation';
import { searchHref } from '@/lib/search';

export const HOME_BUSINESSES = 8;
export const HOME_CITIES = 60;

export interface HomeSectionsProps {
  categories: CategoryLink[];
  newest: BusinessCard[];
  /** The first ones in the order "popular"; those that are not are left out here. */
  popular: BusinessCard[];
  cities: CityWithCount[];
}

/** The public home page. Sections that depend on businesses are left out while there are none. */
export function HomeSections({ categories, newest, popular, cities }: HomeSectionsProps) {
  const t = useTranslations('home');
  const locale = useLocale();
  const best = popular.filter(isPopular);

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-12 px-4 py-8">
      <section className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <Typography variant="title-xl">{t('heading')}</Typography>
          <Typography color="secondary">{t('intro')}</Typography>
        </div>
        <SearchForm />
      </section>
      <Section title={t('categories')}>
        <CategoryNav categories={categories} />
      </Section>
      {newest.length ? (
        <Section title={t('newest')}>
          <BusinessCards businesses={newest} layout="row" />
        </Section>
      ) : null}
      {best.length ? (
        <Section title={t('popular')}>
          <BusinessCards businesses={best} layout="row" />
        </Section>
      ) : null}
      <section className="flex flex-col items-start gap-4 rounded-xl bg-primary-50 p-6">
        <Typography variant="title-l">{t('owners_title')}</Typography>
        <Typography>{t('owners_text')}</Typography>
        <Link
          href="/businesses/new"
          className="inline-flex min-h-12 items-center rounded-lg bg-primary px-6 py-2 text-white transition-colors duration-200 hover:bg-primary-700 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {t('owners_action')}
        </Link>
      </section>
      <Section title={t('about')}>
        <div className="grid gap-4 md:grid-cols-3">
          {(['search', 'choose', 'contact'] as const).map((part) => (
            <InfoCard key={part} title={t(`about_${part}_title`)}>
              {t(`about_${part}_text`)}
            </InfoCard>
          ))}
        </div>
      </Section>
      {cities.length ? (
        <Section title={t('cities')}>
          <ul className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-3 p-0 sm:grid-cols-3 lg:grid-cols-5">
            {cities.slice(0, HOME_CITIES).map(({ slug, name }) => (
              <li key={slug} className="min-w-0 break-words">
                <Link href={searchHref({ city: slug })}>{localizeName(name, locale)}</Link>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </main>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-4">
      <Typography variant="title-l">{title}</Typography>
      {children}
    </section>
  );
}
