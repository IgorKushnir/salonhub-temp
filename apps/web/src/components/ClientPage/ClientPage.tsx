'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type AppointmentScope,
  type ClientDetails,
  type ClientFormInput,
  type ClientFormOutput,
  ClientFormSchema,
  type OwnedBusinessDetails,
} from '@salonhub/shared';
import { Avatar, Button, Notice, Tabs, Textarea, Typography } from '@salonhub/shared/components';
import {
  useAppointmentsQuery,
  useClientQuery,
  useDeleteClientMutation,
  useUpdateClientMutation,
} from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { BusinessSection } from '@/components/BusinessSection';
import { DeleteButton } from '@/components/DeleteButton';
import { LoadFailed } from '@/components/LoadFailed';
import { QueryLoader } from '@/components/QueryLoader';
import { MoreButton, useVisits, type Visits, VisitTable } from '@/components/Visits';
import { Link, useRouter } from '@/i18n/navigation';
import { useErrorMessage, useFieldError, useFocusFirstError } from '@/lib/form-errors';
import { keepNewer } from '@/lib/keep-newer';
import { fullName } from '@/lib/visit-text';
import { useVisitsInTheWayMessage } from '@/lib/visits-in-the-way';

export function ClientPage({ business_id, client_id }: { business_id: string; client_id: string }) {
  return (
    <BusinessSection business_id={business_id} back="clients" managersOnly>
      {(business) => <Loaded key={client_id} business={business} client_id={client_id} />}
    </BusinessSection>
  );
}

function Loaded({ business, client_id }: { business: OwnedBusinessDetails; client_id: string }) {
  const t = useTranslations('client_page');
  const client = useClientQuery(business.id, client_id);
  return (
    <QueryLoader queries={[client]} notFound={t('not_found')}>
      {(details) => <Page business={business} client={details} />}
    </QueryLoader>
  );
}

interface PageProps {
  business: OwnedBusinessDetails;
  client: ClientDetails;
}

const NUMBERS = ['upcoming', 'completed', 'cancelled', 'no_show', 'total'] as const;

function Page({ business, client }: PageProps) {
  const t = useTranslations('client_page');
  const visits = useVisits(business);
  const [tab, setTab] = useState<'visits' | 'notes'>('visits');
  const name = fullName(client);
  const { id, phone, email } = client;

  return (
    <>
      <header className="flex flex-col items-center gap-4 text-center">
        <Avatar name={name} />
        <Typography variant="title-l" as="h1" className="max-w-full break-words">
          {name}
        </Typography>
        <div className="flex max-w-full flex-wrap justify-center gap-x-6 gap-y-2 break-words">
          {phone ? <a href={`tel:${phone}`}>{phone}</a> : null}
          {email ? (
            <a href={`mailto:${email}`} className="min-w-0 break-words">
              {email}
            </a>
          ) : null}
          {phone || email ? null : <span className="text-text-secondary">{t('no_contacts')}</span>}
        </div>
        <Link
          href={{
            pathname: '/businesses/[business_id]/clients/[client_id]/edit',
            params: { business_id: business.id, client_id: id },
          }}
        >
          {t('edit')}
        </Link>
        <Button size="l" onClick={() => visits.create({ id, name, phone })}>
          {t('new_visit')}
        </Button>
      </header>
      {visits.element}
      <dl aria-label={t('numbers')} className="m-0 grid grid-cols-2 gap-4 sm:grid-cols-5">
        {NUMBERS.map((key) => (
          <div
            key={key}
            className="flex flex-col-reverse items-center rounded-xl border border-border bg-white p-4"
          >
            <dt className="text-sm text-text-secondary">{t(`count.${key}`)}</dt>
            <dd className="m-0 text-xl font-semibold text-text-primary">{client.visits[key]}</dd>
          </div>
        ))}
      </dl>
      <Tabs
        aria-label={t('sections')}
        value={tab}
        onChange={setTab}
        tabs={[
          {
            key: 'visits',
            label: t('visits'),
            content: (
              <div className="flex flex-col gap-8">
                <Section business={business} client_id={id} visits={visits} scope="upcoming" />
                <Section business={business} client_id={id} visits={visits} scope="past" />
              </div>
            ),
          },
          {
            key: 'notes',
            label: t('notes'),
            content: <Notes business={business} client={client} />,
          },
        ]}
      />
      <DeleteClient business={business} client={client} />
    </>
  );
}

function Section({
  business,
  client_id,
  visits,
  scope,
}: {
  business: OwnedBusinessDetails;
  client_id: string;
  visits: Visits;
  scope: AppointmentScope;
}) {
  const t = useTranslations('client_page');
  const list = useAppointmentsQuery(business.id, {
    client_id,
    scope,
    // The nearest visits first.
    sort: scope === 'upcoming' ? 'date-asc' : 'date-desc',
  });
  const items = list.data?.pages.flatMap((page) => page.items);
  return (
    <section className="flex flex-col gap-4">
      <h2 className="m-0 text-xl font-semibold text-text-primary">{t(scope)}</h2>
      {!items && list.isError ? <LoadFailed onRetry={() => void list.refetch()} /> : null}
      {items && !items.length ? <Notice>{t(`no_${scope}`)}</Notice> : null}
      {items?.length ? (
        <VisitTable
          withoutClient
          business={business}
          label={t(scope)}
          items={items}
          visits={visits}
        />
      ) : null}
      <MoreButton list={list} />
    </section>
  );
}

const NotesFormSchema = ClientFormSchema.pick({ notes: true });

function Notes({ business, client }: PageProps) {
  const t = useTranslations('client_page');
  const tBusiness = useTranslations('business');
  const save = useUpdateClientMutation(business.id, client.id);
  const errorMessage = useErrorMessage();
  const form = useForm<Pick<ClientFormInput, 'notes'>, unknown, Pick<ClientFormOutput, 'notes'>>({
    resolver: zodResolver(NotesFormSchema),
    defaultValues: { notes: client.notes ?? '' },
    shouldFocusError: false,
  });
  const { register, handleSubmit, watch, formState } = form;
  const formRef = useFocusFirstError(formState);
  const fieldError = useFieldError(formState.errors);

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit((input) => {
        const show = keepNewer(form);
        save.mutate(input, { onSuccess: ({ notes }) => show({ notes: notes ?? '' }) });
      })}
      className="flex flex-col gap-6"
    >
      <Textarea
        {...register('notes')}
        value={watch('notes')}
        label={t('notes_label')}
        hint={t('notes_hint')}
        maxLength={5000}
        rows={6}
        error={fieldError('notes')}
      />
      <Notice tone="error">{errorMessage(save.error)}</Notice>
      {save.isSuccess && !formState.isDirty ? (
        <Notice tone="success">{tBusiness('saved')}</Notice>
      ) : null}
      <Button type="submit" size="l" className="self-start" disabled={save.isPending}>
        {tBusiness('save')}
      </Button>
    </form>
  );
}

function DeleteClient({ business, client }: PageProps) {
  const t = useTranslations('client_page');
  const router = useRouter();
  const remove = useDeleteClientMutation(business.id, client.id);
  const errorMessage = useVisitsInTheWayMessage('clients', business.timezone);
  return (
    <DeleteButton
      label={t('delete')}
      title={t('delete_title')}
      text={t('delete_text', { name: fullName(client) })}
      error={errorMessage(remove.error)}
      mutation={remove}
      onDeleted={() =>
        router.replace({
          pathname: '/businesses/[business_id]/clients',
          params: { business_id: business.id },
        })
      }
    />
  );
}
