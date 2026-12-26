'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { htmlLang } from '@salonhub/internationalization';
import {
  addDays,
  instantToLocal,
  localTimeToInstant,
  type OwnedBusinessDetails,
  type StaffAppointment,
  type StaffEmployee,
  type StaffProcedure,
  startTimes,
  type UpdateAppointmentInput,
  type VisitFormInput,
  type VisitFormOutput,
  VisitFormSchema,
} from '@salonhub/shared';
import {
  Button,
  DateInput,
  Field,
  Notice,
  Select,
  type SelectOption,
  Textarea,
} from '@salonhub/shared/components';
import {
  useBusyTimesQuery,
  useCreateAppointmentMutation,
  useUpdateAppointmentMutation,
} from '@salonhub/shared/queries';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from '@/i18n/navigation';
import { useErrorMessage, useFieldError, useFocusFirstError } from '@/lib/form-errors';
import { useProcedureText } from '@/lib/procedure-text';
import { fullName, useVisitText } from '@/lib/visit-text';
import { ClientField, type KnownClient } from './ClientField';
import { Details } from './VisitDetails';

/** Where in the calendar a new visit was started. */
export interface VisitStart {
  employee_id?: string;
  date?: string;
  /** `HH:mm`. Only a wish: whether it is free is known once a procedure is chosen. */
  time?: string;
}

export interface VisitFormProps {
  business: OwnedBusinessDetails;
  procedures: StaffProcedure[];
  employees: StaffEmployee[];
  user_id: string;
  /** The visit to change. Without it a new one is created. */
  visit?: StaffAppointment;
  /** Client of a new visit. */
  client?: KnownClient;
  /** Starting values of a new visit. */
  initial?: VisitStart;
  now: Date;
  onDirtyChange: (dirty: boolean) => void;
  onSaved: () => void;
}

const DAY_MIN = 24 * 60;
const iso = (instant: string) => new Date(instant).toISOString();

/** Only what differs from the visit the user has opened: others may change the rest meanwhile. */
function changesOf(visit: StaffAppointment, form: VisitFormOutput): UpdateAppointmentInput {
  const { employee_id, procedure_id, starts_at, comment, ...client } = form;
  return {
    ...(employee_id !== visit.employee_id && { employee_id }),
    ...(procedure_id !== visit.procedure_id && { procedure_id }),
    ...(starts_at !== iso(visit.starts_at) && { starts_at }),
    ...(comment !== visit.comment && { comment }),
    ...(('new_client' in client || client.client_id !== visit.client.id) && client),
  };
}

/** Creates a visit or changes a scheduled one. */
export function VisitForm({
  business,
  procedures,
  employees,
  user_id,
  visit,
  client,
  initial,
  now,
  onDirtyChange,
  onSaved,
}: VisitFormProps) {
  const t = useTranslations('visit');
  const tFields = useTranslations('fields');
  const tBusiness = useTranslations('business');
  const tEmployees = useTranslations('employees');
  const tValidation = useTranslations('validation');
  const locale = useLocale();
  const visitText = useVisitText(business);
  const procedureText = useProcedureText(business.currency);
  const errorMessage = useErrorMessage();
  const [saved] = useState(visit);
  const create = useCreateAppointmentMutation(business.id);
  const update = useUpdateAppointmentMutation(business.id, saved?.id ?? '');
  const save = saved ? update : create;

  const manages = business.my_role !== 'EMPLOYEE';
  const bookable = employees.filter((employee) =>
    manages ? employee.is_active : employee.user_id === user_id,
  );
  const own = saved && instantToLocal(saved.starts_at, business.timezone);
  const [start] = useState(() => ({
    date: own?.date ?? initial?.date ?? instantToLocal(now, business.timezone).date,
    time: own?.time ?? '',
  }));
  const [{ date, time }, setDay] = useState(start);
  // Kept until the user chooses a time, also while another date or employee is tried.
  const [wish, setWish] = useState(saved ? undefined : initial?.time);
  const [dateInvalid, setDateInvalid] = useState(false);

  const [first_employee] = useState(() => {
    const wanted = bookable.find(({ id }) => id === initial?.employee_id);
    return (wanted ?? (bookable.length === 1 ? bookable[0] : undefined))?.id ?? '';
  });

  const form = useForm<VisitFormInput, unknown, VisitFormOutput>({
    resolver: zodResolver(VisitFormSchema),
    defaultValues: {
      client_id: saved?.client.id ?? client?.id ?? '',
      first_name: '',
      last_name: '',
      phone: '',
      employee_id: saved?.employee_id ?? first_employee,
      procedure_id: saved?.procedure_id ?? '',
      starts_at: saved ? iso(saved.starts_at) : '',
      comment: saved?.comment ?? '',
    },
    shouldFocusError: false,
  });
  const { register, handleSubmit, watch, setValue, formState } = form;
  const formRef = useFocusFirstError(formState);
  const { errors, isSubmitted } = formState;
  const fieldError = useFieldError(errors);
  const change = { shouldValidate: isSubmitted, shouldDirty: true };
  const [employee_id, procedure_id, starts_at] = watch([
    'employee_id',
    'procedure_id',
    'starts_at',
  ]);
  const dirty = formState.isDirty || date !== start.date;
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  // What the visit has now stays available after it was deleted or switched off for others.
  const employeeOptions = bookable.map(({ id, position, ...name }) => ({
    value: id,
    label: fullName(name),
    description: position ?? undefined,
  }));
  if (saved && !bookable.some(({ id }) => id === saved.employee_id)) {
    employeeOptions.unshift({
      value: saved.employee_id,
      label: fullName(saved.employee),
      description: tEmployees('inactive'),
    });
  }
  const performedBy = (id: string) =>
    procedures.filter(
      ({ status, employee_ids }) => status === 'ACTIVE' && employee_ids.includes(id),
    );
  const offered = performedBy(employee_id);
  const procedureOptions: SelectOption[] = offered.map((procedure) => ({
    value: procedure.id,
    label: procedure.name,
    description: `${procedureText.duration(procedure.duration_min)} · ${procedureText.price(procedure)}`,
  }));
  const sameEmployee = saved?.employee_id === employee_id;
  if (saved && sameEmployee && !offered.some(({ id }) => id === saved.procedure_id)) {
    procedureOptions.unshift({ value: saved.procedure_id, label: saved.procedure.name });
  }

  // The visit keeps its price and duration until the employee or the procedure changes.
  const kept = saved && sameEmployee && saved.procedure_id === procedure_id ? saved : undefined;
  const chosen = offered.find(({ id }) => id === procedure_id);
  const timing = kept ?? chosen;
  const occupied = timing ? timing.duration_min + timing.buffer_after_min : 0;
  // A visit late in the evening may reach the next days.
  const days = Math.ceil(occupied / DAY_MIN) + 1;
  const ready = Boolean(timing && date);
  const busy = useBusyTimesQuery(
    business.id,
    ready ? employee_id : '',
    ready ? Array.from({ length: days }, (_, i) => addDays(date, i)) : [],
  );
  const times =
    timing && date && busy.data
      ? startTimes({
          date,
          timezone: business.timezone,
          busy: busy.data,
          duration_min: timing.duration_min,
          buffer_after_min: timing.buffer_after_min,
          working_hours: business.working_hours,
          now,
          own: saved,
        })
      : undefined;
  const isFree = !starts_at || !times || times.some((option) => option.starts_at === starts_at);

  /** The start at the wished time: empty when it is not free, unknown while the times load. */
  const wished =
    wish && times ? (times.find((option) => option.time === wish)?.starts_at ?? '') : undefined;
  useEffect(() => {
    if (wished === undefined) return;
    setValue('starts_at', wished, { shouldValidate: isSubmitted, shouldDirty: true });
  }, [wished, isSubmitted, setValue]);

  /** Keeps the time of day when the date changes. */
  const place = (next: { date: string; time: string }) => {
    setDay(next);
    const same = own?.date === next.date && own.time === next.time;
    let instant = '';
    if (same) instant = iso(saved!.starts_at);
    else if (next.date && next.time) {
      instant = localTimeToInstant(next.date, next.time, business.timezone).toISOString();
    }
    setValue('starts_at', instant, change);
  };

  const submit = handleSubmit((output) => {
    if (!isFree) return;
    if (saved) {
      update.mutate(changesOf(saved, output), { onSuccess: onSaved });
      return;
    }
    const { comment, ...input } = output;
    create.mutate({ ...input, ...(comment && { comment }) }, { onSuccess: onSaved });
  });

  if (!saved && !procedures.some(({ status }) => status === 'ACTIVE')) {
    return (
      <div className="flex flex-col items-center gap-4">
        <Notice>{t('no_procedures')}</Notice>
        {manages ? (
          <Link
            href={{
              pathname: '/businesses/[business_id]/procedures',
              params: { business_id: business.id },
            }}
          >
            {t('to_procedures')}
          </Link>
        ) : null}
      </div>
    );
  }

  return (
    <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-6">
      <ClientField
        business_id={business.id}
        form={form}
        canSearch={manages}
        initial={
          saved
            ? {
                id: saved.client.id,
                name: visitText.client(saved.client),
                phone: saved.client.phone,
              }
            : client
        }
      />
      <Field htmlFor="visit-employee" label={t('employee')} error={fieldError('employee_id')}>
        <Select
          aria-label={t('employee')}
          placeholder={t('choose')}
          disabled={!manages}
          options={employeeOptions}
          value={employee_id || null}
          onChange={(id) => {
            if (id === employee_id) return;
            setValue('employee_id', id, change);
            if (performedBy(id).some((procedure) => procedure.id === procedure_id)) return;
            setValue('procedure_id', '', change);
            place({ date, time: '' });
          }}
        />
      </Field>
      {employee_id && !procedureOptions.length ? (
        <div className="flex flex-col items-center gap-4">
          <Notice>{t('employee_without_procedures')}</Notice>
          {manages ? (
            <Link
              href={{
                pathname: '/businesses/[business_id]/employees/[employee_id]',
                params: { business_id: business.id, employee_id },
              }}
            >
              {t('to_employee')}
            </Link>
          ) : null}
        </div>
      ) : (
        <Field htmlFor="visit-procedure" label={t('procedure')} error={fieldError('procedure_id')}>
          <Select
            aria-label={t('procedure')}
            placeholder={t('choose')}
            disabled={!employee_id}
            options={procedureOptions}
            value={procedure_id || null}
            onChange={(id) => setValue('procedure_id', id, change)}
          />
        </Field>
      )}
      {timing ? (
        <Details
          items={[
            [
              t(saved && !kept ? 'new_duration' : 'duration'),
              procedureText.duration(timing.duration_min),
            ],
            [
              t(saved && !kept ? 'new_price' : 'price'),
              kept ? visitText.price(kept) : chosen && procedureText.price(chosen),
            ],
          ]}
        />
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <DateInput
          label={t('date')}
          value={date}
          onChange={(next) => {
            // The same date again changes nothing, and must not empty the time.
            if (next !== date) place({ date: next, time });
          }}
          onInvalidChange={setDateInvalid}
          error={dateInvalid || (isSubmitted && !date) ? tValidation('visit_date') : undefined}
          placeholder={tFields('date_placeholder')}
          calendarLabel={tFields('open_calendar')}
          calendarProps={{
            locale: htmlLang[locale],
            prevLabel: tFields('previous_month'),
            nextLabel: tFields('next_month'),
          }}
        />
        <Field
          htmlFor="visit-time"
          label={t('time')}
          hint={ready ? undefined : t('time_hint')}
          error={
            wish && wished === ''
              ? t('wish_taken', { time: wish })
              : isFree
                ? fieldError('starts_at')
                : t('taken')
          }
        >
          <Select
            aria-label={t('time')}
            placeholder={wish && !times ? wish : t('choose')}
            disabled={!ready}
            loading={!times}
            loadingLabel={t(busy.isError ? 'times_failed' : 'time_loading')}
            emptyLabel={t('no_times')}
            options={(times ?? []).map((option) => ({
              value: option.starts_at,
              label: option.time,
              description:
                [option.outside_hours && t('outside_hours'), option.past && t('past')]
                  .filter(Boolean)
                  .join(' · ') || undefined,
            }))}
            openAt={
              (isFree && starts_at) ||
              (wish && times?.find((option) => option.time >= wish)?.starts_at) ||
              (times?.find((option) => !option.outside_hours && !option.past) ?? times?.[0])
                ?.starts_at
            }
            value={starts_at || null}
            onChange={(instant) => {
              setWish(undefined);
              setDay({ date, time: instantToLocal(instant, business.timezone).time });
              setValue('starts_at', instant, change);
            }}
          />
        </Field>
      </div>
      {busy.isError ? (
        <div className="flex flex-col items-center gap-4">
          <Notice tone="error">{t('times_failed')}</Notice>
          <Button variant="primary-outline" onClick={busy.refetch}>
            {tBusiness('retry')}
          </Button>
        </div>
      ) : null}
      <Textarea
        {...register('comment')}
        value={watch('comment')}
        label={`${t('comment')} (${tFields('optional').toLowerCase()})`}
        hint={t('comment_hint')}
        maxLength={1000}
        rows={3}
        error={errors.comment ? tValidation('visit_comment') : undefined}
      />
      <Notice tone="error">{errorMessage(save.error)}</Notice>
      <Button type="submit" size="l" full disabled={save.isPending || Boolean(saved && !dirty)}>
        {saved ? tBusiness('save') : t('create')}
      </Button>
    </form>
  );
}
