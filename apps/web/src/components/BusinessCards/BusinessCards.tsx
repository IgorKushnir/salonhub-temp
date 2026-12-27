'use client';

import { type BusinessCard as Business, localizeName, mediaUrl } from '@salonhub/shared';
import { BusinessCard } from '@salonhub/shared/components';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { useProcedureText } from '@/lib/procedure-text';
import { useRatingText } from '@/lib/rating-text';

const layouts = {
  grid: { list: 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3', item: '' },
  /** Scrolls sideways on a small screen. */
  row: {
    list: 'flex gap-4 overflow-x-auto p-1 lg:grid lg:grid-cols-4 lg:overflow-visible',
    item: 'w-72 shrink-0 lg:w-auto',
  },
};

export interface BusinessCardsProps {
  businesses: Business[];
  layout?: keyof typeof layouts;
  /** Level of the names in the outline of the page. */
  as?: 'h2' | 'h3';
}

export function BusinessCards({ businesses, layout = 'grid', as }: BusinessCardsProps) {
  const { list, item } = layouts[layout];
  return (
    <ul className={`m-0 list-none ${layout === 'grid' ? 'p-0' : ''} ${list}`}>
      {businesses.map((business) => (
        <li key={business.id} className={`flex ${item}`}>
          <Card business={business} as={as} />
        </li>
      ))}
    </ul>
  );
}

function Card({ business, as }: { business: Business; as?: 'h2' | 'h3' }) {
  const t = useTranslations('business');
  const locale = useLocale();
  const { price } = useProcedureText(business.currency);
  const rating = useRatingText();
  return (
    <BusinessCard
      as={as}
      name={business.name}
      href={{ pathname: '/business/[slug]' as const, params: { slug: business.slug } }}
      linkComponent={Link}
      image={mediaUrl(business.image)}
      type={t(`type.${business.type}`)}
      typeTone={business.type === 'MASTER' ? 'success-bold' : 'primary-bold'}
      category={localizeName(business.category.name, locale)}
      address={`${business.address}, ${localizeName(business.city.name, locale)}`}
      rating={rating(business)}
      procedures={business.procedures.map((procedure) => ({
        id: procedure.id,
        name: procedure.name,
        price: price(procedure),
      }))}
      className="w-full"
    />
  );
}
