import {
  localizeName,
  mediaUrl,
  type PublicBusinessDetails,
  SOCIAL_NETWORKS,
} from '@salonhub/shared';
import {
  Avatar,
  Badge,
  CoverImage,
  Icon,
  MapView,
  Rating,
  Typography,
} from '@salonhub/shared/components';
import { useLocale, useTranslations } from 'next-intl';
import { type ReactNode, useId } from 'react';
import { BusinessPhotos } from '@/components/BusinessPhotos';
import { BusinessReviews, type FirstReviews } from '@/components/BusinessReviews';
import { BusinessServices } from '@/components/BusinessServices';
import { BusinessWeek } from '@/components/BusinessWeek';
import { FavoriteButton } from '@/components/FavoriteButton';
import { ShareButton } from '@/components/ShareButton';
import { Link } from '@/i18n/navigation';
import { fullName } from '@/lib/person-name';
import { useRatingText } from '@/lib/rating-text';
import { searchHref } from '@/lib/search';

export interface BusinessPageProps {
  business: PublicBusinessDetails;
  reviews: FirstReviews;
  /** The canonical address in the language of the page. */
  url: string;
}

/** The public page of one business. A section without data is left out. */
export function BusinessPage({ business, reviews, url }: BusinessPageProps) {
  const t = useTranslations('public_business');
  const tBusiness = useTranslations('business');
  const locale = useLocale();
  const rating = useRatingText()(business);
  const { name, images, procedures, employees, description } = business;
  const { city, district, address } = business.location;
  const place = [address, district && localizeName(district.name, locale)]
    .concat(localizeName(city.name, locale))
    .filter(Boolean)
    .join(', ');

  const category = localizeName(business.category.name, locale);

  return (
    <div className="bg-surface-page">
      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8">
        <header className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Link
              href={searchHref({ city: city.slug })}
              aria-label={t('back', { title: localizeName(city.name, locale) })}
              className="text-text-primary"
            >
              <Icon name="arrow-left" className="size-6" />
            </Link>
            <Typography variant="title-xl" className="min-w-0 flex-1 break-words">
              {name}
            </Typography>
            <div className="flex flex-wrap items-center gap-1">
              <FavoriteButton business_id={business.id} />
              <ShareButton title={name} url={url} />
            </div>
          </div>
          <div className="flex items-center gap-4">
            <CoverImage
              src={mediaUrl(images.find(({ kind }) => kind === 'LOGO'))}
              name={name}
              eager
              className="size-14 shrink-0 rounded-lg"
            />
            <div className="flex min-w-0 flex-col gap-2">
              <p className="m-0 break-words">{place}</p>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge tone={business.type === 'MASTER' ? 'success-bold' : 'primary-bold'}>
                  {tBusiness(`type.${business.type}`)}
                </Badge>
                <span>{category}</span>
                {rating ? (
                  <span className="flex items-center gap-2">
                    <Rating value={rating.value} label={rating.label} />
                    {rating.text}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </header>
        <BusinessPhotos name={name} photos={images.filter(({ kind }) => kind !== 'LOGO')} />
        <div className="grid items-start gap-8 lg:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-10 lg:col-span-2">
            {procedures.length ? (
              <BusinessServices
                slug={business.slug}
                procedures={procedures}
                currency={business.currency}
              />
            ) : null}
            {description ? (
              <Section title={t('description')}>
                <p className="m-0 break-words whitespace-pre-line">{description}</p>
              </Section>
            ) : null}
            {employees.length ? (
              <Section title={t('team')}>
                <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
                  {employees.map((employee) => (
                    <li
                      key={employee.id}
                      className="flex items-center gap-3 rounded-xl bg-white p-4"
                    >
                      {employee.avatar ? (
                        <CoverImage
                          src={mediaUrl(employee.avatar)}
                          name={employee.first_name}
                          className="size-14 shrink-0 rounded-full"
                        />
                      ) : (
                        <Avatar name={employee.first_name} className="size-14" />
                      )}
                      <span className="min-w-0 break-words">
                        <span className="block font-semibold">{fullName(employee)}</span>
                        <span className="block text-sm text-text-secondary">
                          {employee.position}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </Section>
            ) : null}
            <BusinessReviews business={business} first={reviews} />
          </div>
          <aside className="flex min-w-0 flex-col gap-6 rounded-xl bg-white p-4 lg:sticky lg:top-22">
            <Place business={business} place={place} />
            <Contacts business={business} />
            <Section title={t('hours')}>
              <BusinessWeek working_hours={business.working_hours} timezone={business.timezone} />
            </Section>
          </aside>
        </div>
      </main>
    </div>
  );
}

function Section({
  title,
  hiddenTitle = false,
  children,
}: {
  title: string;
  /** The title is for screen readers only: the content says what it is. */
  hiddenTitle?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <Typography variant="title-l" id={id} className={hiddenTitle ? 'sr-only' : ''}>
        {title}
      </Typography>
      {children}
    </section>
  );
}

function Place({ business, place }: { business: PublicBusinessDetails; place: string }) {
  const t = useTranslations('public_business');
  const tLocation = useTranslations('business_location');
  const { geo, directions_note } = business.location;
  return (
    <Section title={t('location')} hiddenTitle>
      <MapView
        label={t('map')}
        point={geo}
        markerLabel={business.name}
        zoomInLabel={tLocation('zoom_in')}
        zoomOutLabel={tLocation('zoom_out')}
        failedLabel={t('map_failed')}
        tileUrl={process.env.NEXT_PUBLIC_MAP_TILE_URL || undefined}
        attribution={process.env.NEXT_PUBLIC_MAP_ATTRIBUTION || undefined}
      />
      <address className="flex gap-2 break-words not-italic">
        <Icon name="pin" />
        <span className="min-w-0">{place}</span>
      </address>
      {directions_note ? (
        <p className="m-0 text-sm break-words text-text-secondary">{directions_note}</p>
      ) : null}
      <a
        href={`https://www.google.com/maps/dir/?api=1&destination=${geo.lat},${geo.lng}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        {t('directions')}
      </a>
    </Section>
  );
}

function Contacts({ business: { phones, social_links } }: { business: PublicBusinessDetails }) {
  const t = useTranslations('public_business');
  const tInfo = useTranslations('business_info');
  const networks = SOCIAL_NETWORKS.filter((network) => social_links[network]);
  if (!phones.length && !networks.length) return null;
  return (
    <Section title={t('contacts')}>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {phones.map(({ number, label }) => (
          <li key={number} className="break-words">
            <a href={`tel:${number}`}>{number}</a>
            {label ? ` ${label}` : null}
          </li>
        ))}
        {networks.map((network) => (
          <li key={network}>
            {/* Written by the owner, and nobody checks where it leads. */}
            <a href={social_links[network]} target="_blank" rel="nofollow noopener noreferrer">
              {tInfo(network)}
            </a>
          </li>
        ))}
      </ul>
    </Section>
  );
}
