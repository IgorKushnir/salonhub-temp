'use client';

import {
  type Client,
  nationalPhoneDigits,
  type VisitFormInput,
  type VisitFormOutput,
} from '@salonhub/shared';
import {
  Button,
  Combobox,
  type ComboboxOption,
  Input,
  PhoneInput,
} from '@salonhub/shared/components';
import { useClientsQuery } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { useFieldError } from '@/lib/form-errors';
import { useDebounced } from '@/lib/use-debounced';
import { fullName } from '@/lib/visit-text';

export type KnownClient = Pick<Client, 'id' | 'phone'> & { name: string };

export interface ClientFieldProps {
  business_id: string;
  form: UseFormReturn<VisitFormInput, unknown, VisitFormOutput>;
  /** The client the form starts with. */
  initial?: KnownClient;
  /** Owners and managers. Others do not see the list of clients, so they type the client in. */
  canSearch: boolean;
}

const toOption = ({ id, name, phone }: KnownClient): ComboboxOption => ({
  value: id,
  label: name,
  description: phone ?? undefined,
});

/** Who comes: a client of the business, or a new one with a name and maybe a phone. */
export function ClientField({ business_id, form, initial, canSearch }: ClientFieldProps) {
  const t = useTranslations('visit');
  const tFields = useTranslations('fields');
  const tValidation = useTranslations('validation');
  const { register, watch, setValue, clearErrors, formState } = form;
  const fieldError = useFieldError(formState.errors);
  const [picked, setPicked] = useState(initial && toOption(initial));
  const [typing, setTyping] = useState(!canSearch);
  const [search, setSearch] = useState('');
  const settled = useDebounced(search.trim());
  const client_id = watch('client_id');
  const clients = useClientsQuery(business_id, settled, { enabled: canSearch && !typing });
  const found = clients.data?.pages.flatMap(({ items }) => items) ?? [];
  const chosen = client_id && picked?.value === client_id ? picked : null;
  const change = { shouldValidate: formState.isSubmitted, shouldDirty: true };

  const choose = (option: ComboboxOption | null) => {
    if (option) setPicked(option);
    setValue('client_id', option?.value ?? '', change);
  };
  const type = (names: Partial<Pick<VisitFormInput, 'first_name' | 'last_name' | 'phone'>>) => {
    const { first_name = '', last_name = '', phone = '' } = names;
    setValue('first_name', first_name, { shouldDirty: true });
    setValue('last_name', last_name, { shouldDirty: true });
    setValue('phone', phone, { shouldDirty: true });
    clearErrors(['first_name', 'last_name', 'phone']);
  };
  /** What was typed into the search is a phone or a name. */
  const add = (text: string) => {
    const [first_name = '', ...rest] = text.trim().split(/\s+/);
    const digits = nationalPhoneDigits(text);
    if (digits && /^[+\d\s()-]+$/.test(text)) type({ phone: `+38${digits}` });
    else type({ first_name, last_name: rest.join(' ') });
    setValue('client_id', '', { shouldDirty: true });
    setTyping(true);
  };

  if (chosen || !typing) {
    const text = search.trim();
    return (
      <div className="flex flex-col gap-1">
        <Combobox
          data-autofocus
          label={t('client')}
          hint={chosen || !canSearch ? undefined : t('client_hint')}
          error={
            clients.isError && !chosen
              ? t('clients_failed')
              : formState.errors.first_name && !chosen
                ? tValidation('visit_client')
                : undefined
          }
          autoComplete="off"
          value={chosen}
          readOnly={!canSearch}
          onChange={choose}
          options={found.map((client) => ({
            value: client.id,
            label: fullName(client),
            description: client.phone ?? client.email ?? undefined,
          }))}
          onSearchChange={setSearch}
          status={clients.data && !chosen ? t('clients_found', { count: found.length }) : undefined}
          clearLabel={t('clear_client')}
          action={
            canSearch
              ? { label: text ? t('add_named', { text }) : t('add_client'), onSelect: add }
              : undefined
          }
        />
        {chosen?.description?.startsWith('+') ? (
          <a href={`tel:${chosen.description}`} className="text-sm">
            {chosen.description}
          </a>
        ) : null}
      </div>
    );
  }
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
      <legend className="mb-2 p-0 text-base font-semibold text-text-primary">{t('client')}</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          {...register('first_name')}
          autoComplete="off"
          label={tFields('first_name')}
          error={fieldError('first_name')}
        />
        <Input
          {...register('last_name')}
          autoComplete="off"
          label={`${tFields('last_name')} (${tFields('optional').toLowerCase()})`}
          error={fieldError('last_name')}
        />
      </div>
      <PhoneInput
        label={`${t('phone')} (${tFields('optional').toLowerCase()})`}
        autoComplete="off"
        hint={t('known_phone')}
        value={watch('phone')}
        onChange={(phone) => setValue('phone', phone, change)}
        error={fieldError('phone')}
      />
      {canSearch ? (
        <Button
          variant="ghost"
          size="s"
          className="self-start text-primary"
          onClick={() => {
            type({});
            setSearch('');
            setTyping(false);
          }}
        >
          {t('choose_known')}
        </Button>
      ) : null}
    </fieldset>
  );
}
