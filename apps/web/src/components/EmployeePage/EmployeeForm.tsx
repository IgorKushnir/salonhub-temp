'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type EmployeeFormInput,
  type EmployeeFormOutput,
  EmployeeFormSchema,
  type OwnedBusinessDetails,
  type StaffEmployee,
  type StaffProcedure,
  todayISO,
  type UpdateEmployeeInput,
} from '@salonhub/shared';
import {
  Button,
  Input,
  Notice,
  PhoneInput,
  RadioGroup,
  Switch,
  Tabs,
  type WorkingDay,
  Panel,
} from '@salonhub/shared/components';
import { useCreateEmployeeMutation, useUpdateEmployeeMutation } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { PageActions } from '@/components/PageSlots';
import { type ReactNode, useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { OptionalDateInput } from '@/components/OptionalDateInput';
import { WeekField } from '@/components/WeekField';
import { useRouter } from '@/i18n/navigation';
import { useEmployeeErrorMessage } from '@/lib/employee-errors';
import type { employeeRights } from '@/lib/employee-rights';
import { useFieldError, useFocusFirstError } from '@/lib/form-errors';
import { keepNewer } from '@/lib/keep-newer';
import { toWeek, toWorkingDays } from '@/lib/week';
import { ProcedurePicker } from './ProcedurePicker';

export interface EmployeeFormProps {
  business: OwnedBusinessDetails;
  procedures: StaffProcedure[];
  /** The stored employee; without it the form creates a new one. */
  employee?: StaffEmployee;
  rights: ReturnType<typeof employeeRights>;
}

const TABS = ['data', 'procedures', 'hours'] as const;
type TabKey = (typeof TABS)[number];
const tabOf = (field: string): TabKey =>
  field === 'days' ? 'hours' : field === 'procedure_ids' ? 'procedures' : 'data';

/** Without own hours the form suggests those of the business. */
const daysOf = (business: OwnedBusinessDetails, employee?: StaffEmployee) =>
  toWeek(
    employee?.weekly_hours.length ? toWorkingDays(employee.weekly_hours) : business.working_hours,
  );

const toForm = (
  business: OwnedBusinessDetails,
  employee?: StaffEmployee,
  days: EmployeeFormInput['days'] = daysOf(business, employee),
): EmployeeFormInput => ({
  first_name: employee?.first_name ?? '',
  last_name: employee?.last_name ?? '',
  position: employee?.position ?? '',
  role: employee?.role ?? 'EMPLOYEE',
  phone: employee?.phone ?? '',
  email: employee?.email ?? '',
  start_date: employee ? employee.start_date : todayISO(),
  bookable: employee?.bookable ?? true,
  is_active: employee?.is_active ?? true,
  procedure_ids: employee?.procedure_ids ?? [],
  days,
});

/** Fields that can only be read are disabled together. */
function Fields({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  return (
    <fieldset
      disabled={!enabled}
      className="m-0 flex min-w-0 flex-col gap-6 border-0 p-0 disabled:opacity-70"
    >
      {children}
    </fieldset>
  );
}

export function EmployeeForm({ business, procedures, employee, rights }: EmployeeFormProps) {
  const t = useTranslations('employee_form');
  const tBusiness = useTranslations('business');
  const tFields = useTranslations('fields');
  const tRole = useTranslations('role');
  const tHours = useTranslations('business_hours');
  const router = useRouter();
  const errorMessage = useEmployeeErrorMessage(business.timezone);
  const create = useCreateEmployeeMutation(business.id, { errorMessage });
  const update = useUpdateEmployeeMutation(business.id, employee?.id ?? '', { errorMessage });
  const formId = useId();
  const save = employee ? update : create;

  const form = useForm<EmployeeFormInput, unknown, EmployeeFormOutput>({
    resolver: zodResolver(EmployeeFormSchema),
    defaultValues: toForm(business, employee),
    shouldFocusError: false,
  });
  const { register, handleSubmit, watch, setValue, formState } = form;
  const formRef = useFocusFirstError(formState);
  const { errors, isSubmitted } = formState;
  const fieldError = useFieldError(errors);
  const change = { shouldValidate: isSubmitted, shouldDirty: true };

  const start: TabKey = rights.details || !rights.hours ? 'data' : 'hours';
  const [tab, setTab] = useState<TabKey>(start);
  const [sawHours, setSawHours] = useState(start === 'hours');
  const openTab = (key: TabKey) => {
    setTab(key);
    if (key === 'hours') setSawHours(true);
  };
  const hasHours = Boolean(employee?.weekly_hours.length);
  // A week without working days was saved here, so nothing is suggested instead of it.
  const [closedWeek, setClosedWeek] = useState(false);

  const submit = handleSubmit(
    ({ role, is_active, weekly_hours, ...input }) => {
      if (!employee) {
        create.mutate(
          {
            ...input,
            role: role === 'OWNER' ? undefined : role,
            position: input.position ?? undefined,
            phone: input.phone ?? undefined,
            email: input.email ?? undefined,
            start_date: input.start_date ?? undefined,
            weekly_hours,
          },
          {
            onSuccess: ({ id }) =>
              router.replace({
                pathname: '/businesses/[business_id]/employees/[employee_id]',
                params: { business_id: business.id, employee_id: id },
              }),
          },
        );
        return;
      }
      const changes: UpdateEmployeeInput = rights.details
        ? { ...input, ...(role === 'OWNER' ? {} : { role, is_active }) }
        : {};
      // Suggested hours are stored only if the user has seen them.
      if (hasHours || sawHours) changes.weekly_hours = weekly_hours;
      const show = keepNewer(form);
      const closed = changes.weekly_hours?.length === 0;
      const { days } = form.getValues();
      update.mutate(changes, {
        onSuccess: (saved) => {
          show(toForm(business, saved, closed ? days : undefined));
          setClosedWeek(closed);
        },
      });
    },
    // The first error may be on a tab that is not open.
    (found) => {
      const wrong = Object.keys(found).map(tabOf);
      const first = TABS.find((key) => wrong.includes(key));
      if (first) openTab(first);
    },
  );

  const role = watch('role');
  const data = (
    <Fields enabled={rights.details}>
      {employee ? (
        <Switch
          checked={watch('is_active')}
          disabled={!rights.membership}
          onChange={(on) => setValue('is_active', on, change)}
        >
          {t('active')}
        </Switch>
      ) : null}
      <Input
        {...register('first_name')}
        autoComplete="off"
        label={tFields('first_name')}
        error={fieldError('first_name')}
      />
      <Input
        {...register('last_name')}
        autoComplete="off"
        label={tFields('last_name')}
        error={fieldError('last_name')}
      />
      <Input
        {...register('position')}
        autoComplete="off"
        label={t('position')}
        hint={t('position_hint')}
        error={fieldError('position')}
      />
      {role === 'OWNER' ? (
        <Input label={t('role')} value={tRole('OWNER')} disabled readOnly />
      ) : (
        <Fields enabled={rights.membership}>
          <RadioGroup
            label={t('role')}
            options={(['EMPLOYEE', 'MANAGER'] as const).map((value) => ({
              value,
              label: tRole(value),
              description: t(`role_hint.${value}`),
            }))}
            value={role}
            onChange={(value) => setValue('role', value, change)}
          />
        </Fields>
      )}
      <PhoneInput
        label={tFields('phone')}
        value={watch('phone')}
        onChange={(phone) => setValue('phone', phone, change)}
        error={fieldError('phone')}
      />
      <Input
        {...register('email')}
        type="email"
        autoComplete="off"
        label={tFields('email')}
        hint={t('email_hint')}
        error={fieldError('email')}
      />
      <OptionalDateInput
        label={t('start_date')}
        value={watch('start_date')}
        onChange={(date) => setValue('start_date', date, change)}
        error={fieldError('start_date')}
      />
      <div>
        <Switch
          checked={watch('bookable')}
          disabled={!rights.bookable}
          onChange={(on) => setValue('bookable', on, change)}
        >
          {t('bookable')}
        </Switch>
        {rights.details && !rights.bookable ? (
          <p className="m-0 text-xs text-text-secondary">{t('master_hint')}</p>
        ) : null}
      </div>
    </Fields>
  );

  const contents: Record<TabKey, ReactNode> = {
    data,
    procedures: (
      <Fields enabled={rights.details}>
        <ProcedurePicker
          business={business}
          procedures={procedures}
          value={watch('procedure_ids')}
          onChange={(ids) => setValue('procedure_ids', ids, change)}
        />
      </Fields>
    ),
    hours:
      hasHours || rights.hours ? (
        <Fields enabled={rights.hours}>
          {hasHours || closedWeek ? null : <Notice>{tHours('suggested')}</Notice>}
          <WeekField
            // The contract lets a request leave out some fields; the form always has them.
            value={watch('days') as WorkingDay[]}
            onChange={(days) => setValue('days', days, change)}
            isInvalid={(i) => Boolean(errors.days?.[i])}
          />
        </Fields>
      ) : (
        <Notice>{t('no_hours')}</Notice>
      ),
  };
  const wrongTabs = Object.keys(errors).map(tabOf);

  return (
    <form id={formId} ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-4">
      <Panel className="flex flex-col gap-6">
        <Tabs
          aria-label={t('tabs')}
          tabs={TABS.map((key) => ({
            key,
            label: t(`tab.${key}`),
            invalid: wrongTabs.includes(key),
            content: contents[key],
          }))}
          value={tab}
          onChange={openTab}
          invalidLabel={t('has_errors')}
        />
      </Panel>
      {rights.details || rights.hours ? (
        <PageActions>
          <Button type="submit" form={formId} size="l" disabled={save.isPending}>
            {employee ? tBusiness('save') : t('create')}
          </Button>
        </PageActions>
      ) : null}
    </form>
  );
}
