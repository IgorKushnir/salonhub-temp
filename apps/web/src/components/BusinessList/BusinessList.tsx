'use client';

import { Button, InfoCard, Notice, Typography } from '@salonhub/shared/components';
import {
  useCatalogQuery,
  useMyBusinessesQuery,
  useWorkingBusinessesQuery,
} from '@salonhub/shared/queries';
import { useLocale, useTranslations } from 'next-intl';
import type { ComponentProps } from 'react';
import { LoadFailed } from '@/components/LoadFailed';
import { RequireSignIn } from '@/components/RequireSignIn';
import { Link } from '@/i18n/navigation';

type Href = ComponentProps<typeof Link>['href'];

export function BusinessList() {
  return (
    <RequireSignIn>
      <div className="flex flex-col gap-8">
        <List />
        <WorkingList />
      </div>
    </RequireSignIn>
  );
}

interface CardProps {
  id: string;
  name: string;
  /** Texts below the name; missing ones are left out. */
  details: (string | undefined)[];
}

function BusinessCard({ id, name, details }: CardProps) {
  return (
    <li className="min-w-0 break-words">
      <InfoCard<Href>
        title={name}
        href={{ pathname: '/businesses/[business_id]', params: { business_id: id } }}
        linkComponent={Link}
      >
        {details.filter(Boolean).join(' · ')}
      </InfoCard>
    </li>
  );
}

/** Businesses of others where the user works. */
function WorkingList() {
  const t = useTranslations('businesses');
  const tBusiness = useTranslations('business');
  const tRole = useTranslations('role');
  const list = useWorkingBusinessesQuery();

  if (!list.data) {
    return list.isError ? (
      <LoadFailed text={t('working_failed')} onRetry={() => void list.refetch()} />
    ) : null;
  }
  if (!list.data.length) return null;
  return (
    <section className="flex flex-col gap-4">
      <Typography variant="title-l" as="h2">
        {t('working')}
      </Typography>
      <ul className="m-0 flex list-none flex-col gap-4 p-0">
        {list.data.map(({ id, name, type, role }) => (
          <BusinessCard
            key={id}
            id={id}
            name={name}
            details={[tRole(role), tBusiness(`type.${type}`)]}
          />
        ))}
      </ul>
    </section>
  );
}

function List() {
  const t = useTranslations('businesses');
  const tBusiness = useTranslations('business');
  const list = useMyBusinessesQuery();
  const catalog = useCatalogQuery(useLocale());

  if (!list.data) {
    const retry = () => {
      void list.refetch();
      if (catalog.isError) void catalog.refetch();
    };
    return list.isError ? <LoadFailed onRetry={retry} /> : null;
  }
  const businesses = list.data.pages.flatMap((page) => page.items);
  return (
    <div className="flex flex-col gap-4">
      {businesses.length ? (
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {businesses.map(({ id, name, type, category_id, status }) => (
            <BusinessCard
              key={id}
              id={id}
              name={name}
              details={[
                tBusiness(`type.${type}`),
                catalog.data?.find((category) => category.id === category_id)?.name,
                tBusiness(`status.${status}`),
              ]}
            />
          ))}
        </ul>
      ) : (
        <Notice>{t('empty')}</Notice>
      )}
      {list.isFetchNextPageError ? <Notice tone="error">{tBusiness('load_failed')}</Notice> : null}
      {list.hasNextPage ? (
        <Button
          full
          variant="primary-outline"
          disabled={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          {t('more')}
        </Button>
      ) : null}
      <p className="m-0 text-center">
        <Link href="/businesses/new">{t(businesses.length ? 'create' : 'create_first')}</Link>
      </p>
    </div>
  );
}
