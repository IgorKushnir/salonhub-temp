'use client';

import { Button, InfoCard, Notice } from '@salonhub/shared/components';
import { useCatalogQuery, useMyBusinessesQuery } from '@salonhub/shared/queries';
import { useLocale, useTranslations } from 'next-intl';
import type { ComponentProps } from 'react';
import { LoadFailed } from '@/components/LoadFailed';
import { RequireSignIn } from '@/components/RequireSignIn';
import { Link } from '@/i18n/navigation';

type Href = ComponentProps<typeof Link>['href'];

export function BusinessList() {
  return (
    <RequireSignIn>
      <List />
    </RequireSignIn>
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
            <li key={id} className="min-w-0 break-words">
              <InfoCard<Href>
                title={name}
                href={{ pathname: '/businesses/[business_id]', params: { business_id: id } }}
                linkComponent={Link}
              >
                {[
                  tBusiness(`type.${type}`),
                  catalog.data?.find((category) => category.id === category_id)?.name,
                  tBusiness(`status.${status}`),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </InfoCard>
            </li>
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
