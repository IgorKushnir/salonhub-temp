import { type AdminBusinessDetails, localizeName, SOCIAL_NETWORKS } from '@salonhub/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useInstantText } from '@/lib/instant-text';
import { fullName } from '@/lib/person-name';
import { Facts, OutsideLink } from './Section';

export function BusinessFacts({ business }: { business: AdminBusinessDetails }) {
  const t = useTranslations('admin_business');
  const tInfo = useTranslations('business_info');
  const tBusiness = useTranslations('business');
  const locale = useLocale();
  const instant = useInstantText();
  const { phones, social_links } = business;
  const networks = SOCIAL_NETWORKS.filter((network) => social_links[network]);
  return (
    <Facts
      items={[
        [t('slug'), business.slug],
        [t('type'), tBusiness(`type.${business.type}`)],
        [t('category'), localizeName(business.category, locale)],
        [t('description'), business.description ?? t('none')],
        [
          t('phones'),
          phones.length
            ? phones
                .map(({ number, label }) => (label ? `${number} (${label})` : number))
                .join('\n')
            : t('none'),
        ],
        [
          t('links'),
          networks.length ? (
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {networks.map((network) => (
                <li key={network}>
                  {tInfo(network)}:{' '}
                  <OutsideLink href={social_links[network]!}>{social_links[network]}</OutsideLink>
                </li>
              ))}
            </ul>
          ) : (
            t('none')
          ),
        ],
        [t('currency'), business.currency],
        [t('timezone'), business.timezone],
        [t('owner'), fullName(business.owner)],
        [t('sent'), instant(business.submitted_at)],
      ]}
    />
  );
}

export function LocationFacts({ location }: Pick<AdminBusinessDetails, 'location'>) {
  const t = useTranslations('admin_business');
  const locale = useLocale();
  if (!location) return <p className="m-0">{t('none')}</p>;
  const { address, city, district, directions_note, geo } = location;
  return (
    <>
      <Facts
        items={[
          [t('address'), address],
          [t('city'), localizeName(city, locale)],
          [t('district'), district ? localizeName(district, locale) : t('none')],
          [t('directions'), directions_note ?? t('none')],
        ]}
      />
      <p className="m-0">
        <OutsideLink
          href={`https://www.openstreetmap.org/?mlat=${geo.lat}&mlon=${geo.lng}#map=18/${geo.lat}/${geo.lng}`}
        >
          {t('map')}
        </OutsideLink>
      </p>
    </>
  );
}

const WEEKDAYS = ['1', '2', '3', '4', '5', '6', '7'] as const;

/** All seven days: one that was never saved is closed for clients too. */
export function WorkingHours({ days }: { days: AdminBusinessDetails['working_hours'] }) {
  const t = useTranslations('admin_business');
  const tDay = useTranslations('business_hours.weekday');
  if (!days.length) return <p className="m-0">{t('none')}</p>;
  return (
    <Facts
      items={WEEKDAYS.map((weekday) => {
        const day = days.find((other) => String(other.weekday) === weekday);
        const open = day && !day.is_closed;
        return [tDay(weekday), open ? `${day.opens_at}–${day.closes_at}` : t('closed')];
      })}
    />
  );
}
