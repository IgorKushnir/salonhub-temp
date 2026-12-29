import { type BusinessCard, type CityWithCount, isPopular, localizeName } from '@salonhub/shared';
import { Banner, buttonClasses, LinkGrid, Typography } from '@salonhub/shared/components';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { AddBusinessLink } from '@/components/AddBusinessLink';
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
    <main className="mx-auto flex max-w-6xl flex-col gap-12 px-4 py-10 lg:py-16">
      <section className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <Typography variant="title-xl" className="max-w-3xl lg:text-display">
            {t('heading')}
          </Typography>
          <Typography color="secondary">{t('intro')}</Typography>
        </div>
        <SearchForm />
      </section>
      <section aria-label={t('categories')} className="-mt-6">
        <h2 className="sr-only">{t('categories')}</h2>
        <CategoryNav categories={categories} />
      </section>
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
      <section>
        <Banner
          title={t('owners_title')}
          action={
            <AddBusinessLink className={`${buttonClasses({ size: 'l' })} hover:text-white`}>
              {t('owners_action')}
            </AddBusinessLink>
          }
        >
          {t('owners_text')}
        </Banner>
      </section>
      <Section title={t('about')}>
        <div className="grid gap-6 md:grid-cols-3">
          {(['search', 'choose', 'contact'] as const).map((part) => (
            <div key={part} className="flex flex-col gap-3">
              <Typography variant="title-m">{t(`about_${part}_title`)}</Typography>
              <Typography variant="paragraph-m" color="secondary">
                {t(`about_${part}_text`)}
              </Typography>
            </div>
          ))}
        </div>
      </Section>
      {cities.length ? (
        <Section title={t('cities')}>
          <LinkGrid
            linkComponent={Link}
            links={cities.slice(0, HOME_CITIES).map(({ slug, name }) => ({
              key: slug,
              label: localizeName(name, locale),
              href: searchHref({ city: slug }),
            }))}
          />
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
