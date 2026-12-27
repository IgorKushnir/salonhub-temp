'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type CatalogSuggestionKind,
  type CatalogTree,
  fromMinorUnits,
  localizeName,
  MAX_INT,
  type OwnedBusinessDetails,
  PRICE_TYPES,
  type ProcedureFormInput,
  type ProcedureFormOutput,
  ProcedureFormSchema,
  type StaffEmployee,
  type StaffProcedure,
} from '@salonhub/shared';
import {
  Button,
  DurationInput,
  Field,
  Input,
  Notice,
  NumberInput,
  RadioGroup,
  Select,
  Switch,
  Panel,
} from '@salonhub/shared/components';
import {
  useCatalogSuggestionsQuery,
  useCreateProcedureMutation,
  useUpdateProcedureMutation,
} from '@salonhub/shared/queries';
import { useLocale, useTranslations } from 'next-intl';
import { PageActions } from '@/components/PageSlots';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { SuggestionDialog } from '@/components/SuggestionDialog';
import { useRouter } from '@/i18n/navigation';
import { useFieldError, useFocusFirstError } from '@/lib/form-errors';
import { keepNewer } from '@/lib/keep-newer';
import { PerformersField } from './PerformersField';
import { type WaitingSuggestion, waitingSuggestions } from './waiting-suggestions';

export interface ProcedureFormProps {
  business: OwnedBusinessDetails;
  catalog: CatalogTree;
  employees: StaffEmployee[];
  /** The stored procedure; without it the form creates a new one. */
  procedure?: StaffProcedure;
}

const toForm = (procedure: StaffProcedure): ProcedureFormInput => ({
  category_id: procedure.category.id,
  // A suggestion that waits is shown as the choice; after a rejection the real group is.
  ...(procedure.suggestion?.status === 'PENDING'
    ? { group_id: '', suggestion_id: procedure.suggestion.id }
    : { group_id: procedure.group_id, suggestion_id: '' }),
  name: procedure.name,
  duration_min: procedure.duration_min,
  buffer_after_min: procedure.buffer_after_min,
  price_type: procedure.price_type,
  price: procedure.price === null ? null : fromMinorUnits(procedure.price),
  online_booking: procedure.online_booking,
  status: procedure.status,
  employee_ids: procedure.employee_ids,
});

const emptyForm = (employees: StaffEmployee[]): ProcedureFormInput => ({
  category_id: '',
  group_id: '',
  suggestion_id: '',
  name: '',
  duration_min: null,
  buffer_after_min: 0,
  price_type: 'FIXED',
  price: null,
  online_booking: true,
  status: 'ACTIVE',
  employee_ids: employees.filter((employee) => employee.is_active).map(({ id }) => id),
});

export function ProcedureForm({ business, catalog, employees, procedure }: ProcedureFormProps) {
  const t = useTranslations('procedure_form');
  const tBusiness = useTranslations('business');
  const tSuggestions = useTranslations('suggestions');
  const locale = useLocale();
  const router = useRouter();
  const create = useCreateProcedureMutation(business.id);
  const update = useUpdateProcedureMutation(business.id, procedure?.id ?? '');
  const formId = useId();
  const save = procedure ? update : create;
  const [suggesting, setSuggesting] = useState<CatalogSuggestionKind | null>(null);
  /**
   * What was chosen in this form. It stays an option while it is chosen, also when it was answered
   * in the meantime or the list cannot be loaded: the server knows what to do with it.
   */
  const [picked, setPicked] = useState<WaitingSuggestion | undefined>(
    () => waitingSuggestions([], catalog, procedure)[0],
  );
  const suggestions = useCatalogSuggestionsQuery(business.id);

  const form = useForm<ProcedureFormInput, unknown, ProcedureFormOutput>({
    resolver: zodResolver(ProcedureFormSchema),
    defaultValues: procedure ? toForm(procedure) : emptyForm(employees),
    shouldFocusError: false,
  });
  const { register, handleSubmit, watch, setValue, formState } = form;
  const formRef = useFocusFirstError(formState);
  const { errors, isSubmitted } = formState;
  const fieldError = useFieldError(errors);
  const change = { shouldValidate: isSubmitted, shouldDirty: true };
  const [category_id, group_id, suggestion_id, price_type, online_booking, employee_ids] = watch([
    'category_id',
    'group_id',
    'suggestion_id',
    'price_type',
    'online_booking',
    'employee_ids',
  ]);

  const options = (nodes: { id: string; name: string }[], saved?: StaffProcedure['group']) => {
    const found = nodes.map(({ id, name }) => ({ value: id, label: name }));
    // What the procedure already has stays available after it is no longer offered to others.
    if (saved && !nodes.some(({ id }) => id === saved.id)) {
      const label = t('no_longer_offered', { name: localizeName(saved.name, locale) });
      found.push({ value: saved.id, label });
    }
    return found;
  };
  const waiting = waitingSuggestions(suggestions.data ?? [], catalog, procedure);
  if (picked && picked.id === suggestion_id && !waiting.some(({ id }) => id === picked.id)) {
    waiting.push(picked);
  }
  const waitingOptions = (kind: CatalogSuggestionKind) =>
    waiting
      .filter(
        (item) => item.kind === kind && (kind === 'CATEGORY' || item.parent_id === category_id),
      )
      .map(({ id, name }) => ({ value: id, label: t('waiting', { name }) }));
  const chosen = waiting.find(({ id }) => id === suggestion_id);
  const newCategory = chosen?.kind === 'CATEGORY' ? chosen : undefined;
  const parent = catalog.find(({ id }) => id === category_id);
  const parentName =
    parent?.name ?? (procedure ? localizeName(procedure.category.name, locale) : '');

  /** Either a group or a suggestion; `category_id` is always a category of the catalog. */
  const choose = (choice: { category_id: string; group_id?: string }) => {
    setPicked(undefined);
    setValue('suggestion_id', '', change);
    setValue('category_id', choice.category_id, change);
    setValue('group_id', choice.group_id ?? '', change);
  };
  const chooseSuggestion = (suggestion: WaitingSuggestion) => {
    setPicked(suggestion);
    setValue('suggestion_id', suggestion.id, change);
    setValue('category_id', suggestion.parent_id, change);
    setValue('group_id', '', change);
  };

  const submit = handleSubmit((input) => {
    if (procedure) {
      const show = keepNewer(form);
      update.mutate(input, { onSuccess: (saved) => show(toForm(saved)) });
      return;
    }
    const { group_id, suggestion_id, name, duration_min, buffer_after_min, price_type, price } =
      input;
    create.mutate(
      {
        group_id,
        suggestion_id,
        name,
        duration_min,
        buffer_after_min,
        price_type,
        price: price ?? undefined,
        online_booking: input.online_booking,
        employee_ids: input.employee_ids,
      },
      {
        onSuccess: () =>
          router.replace({
            pathname: '/businesses/[business_id]/procedures',
            params: { business_id: business.id },
          }),
      },
    );
  });

  const suggest = (kind: CatalogSuggestionKind) => (
    <Button
      variant="ghost"
      size="s"
      className="self-start text-primary"
      onClick={() => {
        setSuggesting(kind);
      }}
    >
      {tSuggestions(`suggest.${kind}`)}
    </Button>
  );
  const groupHint = () => {
    if (newCategory) return t('waiting_category_hint', { category: parentName });
    if (chosen) return t('waiting_group_hint');
    return category_id ? undefined : t('group_hint');
  };
  const rejected = procedure?.suggestion?.status === 'REJECTED' ? procedure.suggestion : null;
  const nobody = !employees.some(
    ({ id, is_active, bookable }) => is_active && bookable && employee_ids.includes(id),
  );

  return (
    <>
      <form id={formId} ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-4">
        <Panel className="flex flex-col gap-6">
          {procedure ? (
            <Switch
              checked={watch('status') === 'ACTIVE'}
              onChange={(on) => setValue('status', on ? 'ACTIVE' : 'INACTIVE', change)}
            >
              {t('active')}
            </Switch>
          ) : null}
          {rejected ? (
            <Notice>
              {t('rejected', { name: rejected.name, reason: rejected.reason ?? '' })}
              <span className="mt-1 block">{t('rejected_hint')}</span>
            </Notice>
          ) : null}
          <div className="flex flex-col gap-2">
            <Field
              htmlFor="procedure-category"
              label={t('category')}
              error={fieldError('category_id')}
            >
              <Select
                aria-label={t('category')}
                placeholder={t('choose')}
                options={[...options(catalog, procedure?.category), ...waitingOptions('CATEGORY')]}
                value={(newCategory?.id ?? category_id) || null}
                onChange={(id) => {
                  if (id === (newCategory?.id ?? category_id)) return;
                  const suggestion = waiting.find((item) => item.id === id);
                  if (suggestion) chooseSuggestion(suggestion);
                  else choose({ category_id: id });
                }}
              />
            </Field>
            {suggest('CATEGORY')}
          </div>
          <div className="flex flex-col gap-2">
            <Field
              htmlFor="procedure-group"
              label={t('group')}
              hint={groupHint()}
              error={fieldError('group_id')}
            >
              <Select
                aria-label={t('group')}
                placeholder={
                  (newCategory && parent?.groups.find(({ slug }) => slug === 'other')?.name) ||
                  t('choose')
                }
                disabled={!category_id || Boolean(newCategory)}
                options={[
                  ...options(
                    parent?.groups ?? [],
                    procedure?.category.id === category_id ? procedure?.group : undefined,
                  ),
                  ...waitingOptions('GROUP'),
                ]}
                value={(newCategory ? '' : chosen?.id || group_id) || null}
                onChange={(id) => {
                  const suggestion = waiting.find((item) => item.id === id);
                  if (suggestion) chooseSuggestion(suggestion);
                  else choose({ category_id, group_id: id });
                }}
              />
            </Field>
            {/* A group cannot be suggested for a category that does not exist yet. */}
            {newCategory ? null : suggest('GROUP')}
          </div>
          <Input
            {...register('name')}
            autoComplete="off"
            label={t('name')}
            hint={t('name_hint')}
            error={fieldError('name')}
          />
          <DurationInput
            label={t('duration')}
            hoursLabel={t('hours')}
            minutesLabel={t('minutes')}
            value={watch('duration_min')}
            onChange={(minutes) => setValue('duration_min', minutes, change)}
            error={fieldError('duration_min')}
          />
          <DurationInput
            label={t('buffer')}
            hoursLabel={t('hours')}
            minutesLabel={t('minutes')}
            value={watch('buffer_after_min')}
            onChange={(minutes) => setValue('buffer_after_min', minutes, change)}
            hint={t('buffer_hint')}
            error={fieldError('buffer_after_min')}
          />
          <RadioGroup
            label={t('price_type')}
            options={PRICE_TYPES.map((value) => ({ value, label: t(`price_types.${value}`) }))}
            value={price_type}
            onChange={(value) => setValue('price_type', value, change)}
            className="sm:grid-flow-col"
          />
          {price_type === 'FREE' ? null : (
            <NumberInput
              label={t('price', { currency: business.currency })}
              decimals={2}
              min={0}
              max={MAX_INT / 100}
              autoComplete="off"
              value={watch('price')}
              onChange={(price) => setValue('price', price, change)}
              error={fieldError('price')}
            />
          )}
          <Switch
            checked={online_booking}
            onChange={(on) => setValue('online_booking', on, change)}
          >
            {t('online_booking')}
          </Switch>
          <PerformersField
            employees={employees}
            saved={procedure?.employee_ids ?? []}
            value={employee_ids}
            onChange={(ids) => setValue('employee_ids', ids, change)}
          />
          {online_booking && nobody ? <Notice>{t('nobody')}</Notice> : null}
        </Panel>
        <PageActions>
          <Button type="submit" form={formId} size="l" disabled={save.isPending}>
            {procedure ? tBusiness('save') : t('create')}
          </Button>
        </PageActions>
      </form>
      {suggesting ? (
        <SuggestionDialog
          business_id={business.id}
          kind={suggesting}
          catalog={catalog}
          category_id={category_id}
          onClose={() => setSuggesting(null)}
          onSent={(suggestion) => {
            setSuggesting(null);
            const { id, kind, name, category, nearest_category } = suggestion;
            chooseSuggestion({ id, kind, name, parent_id: (category ?? nearest_category)!.id });
          }}
          onChoose={(chosen) => {
            setSuggesting(null);
            choose(chosen);
          }}
        />
      ) : null}
    </>
  );
}
