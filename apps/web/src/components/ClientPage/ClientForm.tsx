'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type ClientDetails,
  type ClientFormInput,
  type ClientFormOutput,
  ClientFormSchema,
  editClientFormSchema,
  type OwnedBusinessDetails,
} from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { Button, Input, PhoneInput, Textarea, Panel } from '@salonhub/shared/components';
import {
  useClientQuery,
  useCreateClientMutation,
  useUpdateClientMutation,
} from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { PageActions } from '@/components/PageSlots';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { BusinessSection } from '@/components/BusinessSection';
import { QueryLoader } from '@/components/QueryLoader';
import { Link, useRouter } from '@/i18n/navigation';
import { useFieldError, useFocusFirstError } from '@/lib/form-errors';

export function NewClient({ business_id }: { business_id: string }) {
  return (
    <BusinessSection business_id={business_id} back="clients" managersOnly>
      {(business) => <ClientForm business={business} />}
    </BusinessSection>
  );
}

export function EditClient({ business_id, client_id }: { business_id: string; client_id: string }) {
  return (
    <BusinessSection business_id={business_id} back="clients" managersOnly>
      {(business) => <Edit key={client_id} business={business} client_id={client_id} />}
    </BusinessSection>
  );
}

function Edit({ business, client_id }: { business: OwnedBusinessDetails; client_id: string }) {
  const t = useTranslations('client_page');
  const client = useClientQuery(business.id, client_id);
  return (
    <QueryLoader queries={[client]} notFound={t('not_found')}>
      {(saved) => <ClientForm business={business} client={saved} />}
    </QueryLoader>
  );
}

const FIELDS = ['first_name', 'last_name', 'phone', 'email', 'notes'] as const;

/** Which contact another client of the business already has, and who that is. */
function takenContact(error: unknown) {
  if (!(error instanceof ApiError)) return null;
  const field = ({ CLIENT_PHONE_TAKEN: 'phone', CLIENT_EMAIL_TAKEN: 'email' } as const)[
    error.code ?? ''
  ];
  const { client_id } = (error.data ?? {}) as { client_id?: string };
  return field && client_id ? { field, client_id } : null;
}

interface ClientFormProps {
  business: OwnedBusinessDetails;
  /** The client to change. Without it a new one is added. */
  client?: ClientDetails;
}

function ClientForm({ business, client }: ClientFormProps) {
  const t = useTranslations('client_form');
  const tPage = useTranslations('client_page');
  const tFields = useTranslations('fields');
  const tBusiness = useTranslations('business');
  const router = useRouter();
  const create = useCreateClientMutation(business.id);
  const update = useUpdateClientMutation(business.id, client?.id ?? '');
  const formId = useId();
  const save = client ? update : create;
  const { register, handleSubmit, watch, setValue, formState } = useForm<
    ClientFormInput,
    unknown,
    ClientFormOutput
  >({
    resolver: zodResolver(client ? editClientFormSchema(client.phone) : ClientFormSchema),
    defaultValues: {
      first_name: client?.first_name ?? '',
      last_name: client?.last_name ?? '',
      phone: client?.phone ?? '',
      email: client?.email ?? '',
      notes: client?.notes ?? '',
    },
    shouldFocusError: false,
  });
  const formRef = useFocusFirstError(formState);
  const fieldError = useFieldError(formState.errors);
  const { dirtyFields } = formState;
  const optional = (label: string) => `${label} (${tFields('optional').toLowerCase()})`;
  const page = (client_id: string) =>
    ({
      pathname: '/businesses/[business_id]/clients/[client_id]',
      params: { business_id: business.id, client_id },
    }) as const;

  const contact = takenContact(save.error);
  // The message goes away once the user corrects the contact.
  const sent = contact && save.variables?.[contact.field];
  const taken = contact && watch(contact.field).trim() === sent ? contact : null;
  const existing = (field: 'phone' | 'email') =>
    taken?.field === field ? <Link href={page(taken.client_id)}>{t('open_existing')}</Link> : null;

  const submit = handleSubmit((input) => {
    const open = ({ id }: { id: string }) => router.replace(page(id));
    if (client) {
      const changed = FIELDS.filter((field) => dirtyFields[field]);
      if (!changed.length) return open(client);
      const changes = Object.fromEntries(changed.map((field) => [field, input[field]]));
      return update.mutate(changes, { onSuccess: open });
    }
    const filled = Object.fromEntries(
      Object.entries(input).filter(([, value]) => value !== null),
    ) as typeof create.variables & object;
    create.mutate(filled, { onSuccess: open });
  });

  return (
    <form id={formId} ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-4">
      <Panel className="flex flex-col gap-6">
        <Input
          {...register('first_name')}
          autoComplete="off"
          label={tFields('first_name')}
          error={fieldError('first_name')}
        />
        <Input
          {...register('last_name')}
          autoComplete="off"
          label={optional(tFields('last_name'))}
          error={fieldError('last_name')}
        />
        <div className="flex flex-col gap-2">
          <PhoneInput
            label={optional(tFields('phone'))}
            autoComplete="off"
            value={watch('phone')}
            onChange={(phone) =>
              setValue('phone', phone, { shouldValidate: formState.isSubmitted, shouldDirty: true })
            }
            error={taken?.field === 'phone' ? t('phone_taken') : fieldError('phone')}
          />
          {existing('phone')}
        </div>
        <div className="flex flex-col gap-2">
          <Input
            {...register('email')}
            type="email"
            autoComplete="off"
            label={optional(tFields('email'))}
            error={taken?.field === 'email' ? t('email_taken') : fieldError('email')}
          />
          {existing('email')}
        </div>
        <Textarea
          {...register('notes')}
          value={watch('notes')}
          label={optional(tPage('notes_label'))}
          hint={tPage('notes_hint')}
          maxLength={5000}
          error={fieldError('notes')}
        />
      </Panel>
      <PageActions>
        <Button type="submit" form={formId} size="l" disabled={save.isPending}>
          {client ? tBusiness('save') : t('create')}
        </Button>
      </PageActions>
    </form>
  );
}
