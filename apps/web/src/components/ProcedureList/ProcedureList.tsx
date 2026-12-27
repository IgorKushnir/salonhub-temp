'use client';

import { localizeName, type OwnedBusinessDetails, type StaffProcedure } from '@salonhub/shared';
import {
  Button,
  InfoCard,
  Input,
  Notice,
  Select,
  Typography,
  buttonClasses,
  Icon,
  EmptyState,
  Panel,
} from '@salonhub/shared/components';
import { useProceduresQuery } from '@salonhub/shared/queries';
import { useLocale, useTranslations } from 'next-intl';
import { PageActions } from '@/components/PageSlots';
import { type ComponentProps, useState } from 'react';
import { BusinessSection } from '@/components/BusinessSection';
import { QueryLoader } from '@/components/QueryLoader';
import { Link } from '@/i18n/navigation';
import { useProcedureText } from '@/lib/procedure-text';
import { SuggestionList } from './SuggestionList';

type Href = ComponentProps<typeof Link>['href'];

export function ProcedureList({ business_id }: { business_id: string }) {
  return (
    <BusinessSection business_id={business_id} back="business">
      {(business) => (
        <>
          <Loaded business={business} />
          {business.my_role === 'EMPLOYEE' ? null : <SuggestionList business_id={business.id} />}
        </>
      )}
    </BusinessSection>
  );
}

function Loaded({ business }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('business');
  return (
    <QueryLoader queries={[useProceduresQuery(business.id)]} notFound={t('not_found')}>
      {(procedures) => <List business={business} procedures={procedures} />}
    </QueryLoader>
  );
}

/** Splits a list that is already ordered into runs with the same category or group. */
function runs(procedures: StaffProcedure[], by: 'category' | 'group') {
  const found: { node: StaffProcedure['category']; items: StaffProcedure[] }[] = [];
  for (const procedure of procedures) {
    const last = found.at(-1);
    if (last?.node.id === procedure[by].id) last.items.push(procedure);
    else found.push({ node: procedure[by], items: [procedure] });
  }
  return found;
}

const ALL = 'all';

function List({
  business,
  procedures,
}: {
  business: OwnedBusinessDetails;
  procedures: StaffProcedure[];
}) {
  const t = useTranslations('procedures');
  const locale = useLocale();
  const [search, setSearch] = useState('');
  const [category_id, setCategoryId] = useState(ALL);
  const params = { business_id: business.id };
  const manages = business.my_role !== 'EMPLOYEE';
  const create = (label: string) =>
    manages ? (
      <Link
        href={{ pathname: '/businesses/[business_id]/procedures/new', params }}
        className={`${buttonClasses({ size: 'l' })} self-start hover:text-white`}
      >
        <Icon name="plus" />
        {label}
      </Link>
    ) : null;

  if (!procedures.length) {
    return (
      <>
        <EmptyState actions={create(t('create_first'))}>{t('empty')}</EmptyState>
      </>
    );
  }

  const text = search.trim().toLowerCase();
  const found = procedures.filter(
    ({ name, category }) =>
      name.toLowerCase().includes(text) && (category_id === ALL || category.id === category_id),
  );
  return (
    <>
      <PageActions>{create(t('create'))}</PageActions>
      <Panel className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            type="search"
            label={t('search')}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className="flex flex-col gap-1">
            <span aria-hidden="true" className="text-sm text-text-primary">
              {t('category')}
            </span>
            <Select
              aria-label={t('category')}
              options={[
                { value: ALL, label: t('all_categories') },
                ...runs(procedures, 'category').map(({ node }) => ({
                  value: node.id,
                  label: localizeName(node.name, locale),
                })),
              ]}
              value={category_id}
              onChange={setCategoryId}
            />
          </div>
        </div>
        {found.length ? null : (
          <div className="flex flex-col items-center gap-4">
            <Notice>{t('nothing_found')}</Notice>
            <Button
              variant="primary-outline"
              onClick={() => {
                setSearch('');
                setCategoryId(ALL);
              }}
            >
              {t('clear_search')}
            </Button>
          </div>
        )}
        {runs(found, 'category').map((category) => (
          <section key={category.node.id} className="flex flex-col gap-4">
            <Typography variant="title-l" as="h2">
              {localizeName(category.node.name, locale)}
            </Typography>
            {runs(category.items, 'group').map((group) => (
              <section key={group.node.id} className="flex flex-col gap-2">
                <Typography variant="title-m" as="h3">
                  {localizeName(group.node.name, locale)}
                </Typography>
                <ul className="m-0 grid list-none gap-2 p-0 md:grid-cols-2">
                  {group.items.map((procedure) => (
                    <li key={procedure.id} className="min-w-0 break-words">
                      <ProcedureCard business={business} procedure={procedure} link={manages} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </section>
        ))}
      </Panel>
    </>
  );
}

function ProcedureCard({
  business,
  procedure,
  link,
}: {
  business: OwnedBusinessDetails;
  procedure: StaffProcedure;
  link: boolean;
}) {
  const t = useTranslations('procedures');
  const text = useProcedureText(business.currency);
  const { suggestion } = procedure;
  const href: Href = {
    pathname: '/businesses/[business_id]/procedures/[procedure_id]',
    params: { business_id: business.id, procedure_id: procedure.id },
  };
  return (
    <InfoCard<Href>
      title={procedure.name}
      href={link ? href : undefined}
      linkComponent={Link}
      className={procedure.status === 'INACTIVE' ? 'opacity-70' : ''}
    >
      {[
        text.duration(procedure.duration_min),
        text.price(procedure),
        procedure.status === 'INACTIVE' ? t('inactive') : '',
      ]
        .filter(Boolean)
        .join(' · ')}
      {suggestion && suggestion.status !== 'APPROVED' ? (
        <span className="mt-1 block text-sm text-text-secondary">
          {t(suggestion.status === 'PENDING' ? 'waiting' : 'rejected', { name: suggestion.name })}
        </span>
      ) : null}
    </InfoCard>
  );
}
