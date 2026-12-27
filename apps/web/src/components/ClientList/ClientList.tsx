'use client';

import type { ClientListItem, OwnedBusinessDetails } from '@salonhub/shared';
import {
  Avatar,
  DataTable,
  Input,
  buttonClasses,
  Icon,
  EmptyState,
} from '@salonhub/shared/components';
import { useClientsQuery } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { PageActions } from '@/components/PageSlots';
import { useState } from 'react';
import { BusinessSection } from '@/components/BusinessSection';
import { LoadFailed } from '@/components/LoadFailed';
import { MoreButton } from '@/components/Visits';
import { Link, useRouter } from '@/i18n/navigation';
import { useDebounced } from '@/lib/use-debounced';
import { fullName, useVisitText } from '@/lib/visit-text';

export function ClientList({ business_id }: { business_id: string }) {
  return (
    <BusinessSection business_id={business_id} back="business" managersOnly>
      {(business) => <List key={business.id} business={business} />}
    </BusinessSection>
  );
}

function List({ business }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('clients');
  const text = useVisitText(business);
  const router = useRouter();
  const [search, setSearch] = useState('');
  const settled = useDebounced(search.trim());
  const list = useClientsQuery(business.id, settled);
  const items = list.data?.pages.flatMap((page) => page.items);
  const page = ({ id }: ClientListItem) =>
    ({
      pathname: '/businesses/[business_id]/clients/[client_id]',
      params: { business_id: business.id, client_id: id },
    }) as const;

  return (
    <>
      <PageActions>
        <Link
          href={{
            pathname: '/businesses/[business_id]/clients/new',
            params: { business_id: business.id },
          }}
          className={`${buttonClasses({ size: 'l' })} self-start hover:text-white`}
        >
          <Icon name="plus" />
          {t('create')}
        </Link>
      </PageActions>
      <Input
        className="sm:max-w-md"
        type="search"
        aria-label={t('search')}
        placeholder={t('search')}
        autoComplete="off"
        maxLength={120}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {!items && list.isError ? <LoadFailed onRetry={() => void list.refetch()} /> : null}
      {items && !items.length ? (
        <EmptyState>{t(settled ? 'nothing_found' : 'empty')}</EmptyState>
      ) : null}
      {items?.length ? (
        <DataTable
          aria-label={t('list')}
          rows={items}
          rowKey={({ id }) => id}
          onRowClick={(client) => router.push(page(client))}
          columns={[
            {
              key: 'name',
              label: t('name'),
              cell: (client) => (
                <span className="flex min-w-0 items-center gap-3">
                  <Avatar name={client.first_name} />
                  <span className="min-w-0 break-words">
                    <Link href={page(client)}>{fullName(client)}</Link>
                  </span>
                </span>
              ),
            },
            {
              key: 'phone',
              label: t('phone'),
              cell: ({ phone }) => (phone ? <a href={`tel:${phone}`}>{phone}</a> : '—'),
            },
            {
              key: 'email',
              label: t('email'),
              cell: ({ email }) => (email ? <a href={`mailto:${email}`}>{email}</a> : '—'),
            },
            {
              key: 'last_visit',
              label: t('last_visit'),
              cell: ({ last_visit }) => (last_visit ? text.range(last_visit) : t('no_visits')),
            },
          ]}
        />
      ) : null}
      <MoreButton list={list} />
    </>
  );
}
