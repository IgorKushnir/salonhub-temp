'use client';

import { type AdminBusinessItem, localizeName } from '@salonhub/shared';
import { Badge, InfoCard, Notice, Typography } from '@salonhub/shared/components';
import { useAdminBusinessesQuery } from '@salonhub/shared/queries/admin';
import { useLocale, useTranslations } from 'next-intl';
import type { ComponentProps } from 'react';
import { LoadFailed } from '@/components/LoadFailed';
import { MoreButton } from '@/components/Visits/MoreButton';
import { Link } from '@/i18n/navigation';
import { useInstantText } from '@/lib/instant-text';

/** Businesses that wait for approval, the longest waiting first. */
export function AdminBusinessList() {
  const t = useTranslations('admin_businesses');
  const tAdmin = useTranslations('admin');
  const list = useAdminBusinessesQuery();

  if (!list.data) {
    return list.isError ? <LoadFailed onRetry={() => void list.refetch()} /> : null;
  }
  const { pages } = list.data;
  const businesses = pages.flatMap((page) => page.items);
  if (!businesses.length) return <Notice>{t('empty')}</Notice>;
  return (
    <div className="flex flex-col gap-4">
      <Typography color="secondary" className="text-center">
        {tAdmin('total', { total: pages.at(-1)!.total })}
      </Typography>
      <ul className="m-0 flex list-none flex-col gap-4 p-0">
        {businesses.map((business) => (
          <li key={business.id} className="min-w-0 break-words">
            <Row business={business} />
          </li>
        ))}
      </ul>
      <MoreButton list={list} />
    </div>
  );
}

function Row({ business }: { business: AdminBusinessItem }) {
  const t = useTranslations('admin_businesses');
  const tBusiness = useTranslations('business');
  const locale = useLocale();
  const instant = useInstantText();
  const { id, name, type, category, city, submitted_at, approved_before } = business;
  return (
    <InfoCard<ComponentProps<typeof Link>['href']>
      title={name}
      href={{ pathname: '/admin/businesses/[business_id]', params: { business_id: id } }}
      linkComponent={Link}
    >
      <span className="block">
        {[
          tBusiness(`type.${type}`),
          localizeName(category, locale),
          city && localizeName(city, locale),
        ]
          .filter(Boolean)
          .join(' · ')}
      </span>
      <span className="mt-1 block text-sm text-text-secondary">
        {t('sent', { date: instant(submitted_at) })}
      </span>
      {approved_before ? (
        <Badge tone="primary" className="mt-2">
          {t('changed')}
        </Badge>
      ) : null}
    </InfoCard>
  );
}
