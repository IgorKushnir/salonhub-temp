'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  defaultWorkingWeek,
  SetWorkingHoursSchema,
  type OwnedBusinessDetails,
  type WorkingHour,
} from '@salonhub/shared';
import { Button, Notice, WorkingHoursInput, type WorkingDay } from '@salonhub/shared/components';
import { useSetWorkingHoursMutation } from '@salonhub/shared/queries';
import { useTranslations, type Messages } from 'next-intl';
import { useForm } from 'react-hook-form';
import { BusinessSection } from '@/components/BusinessSection';
import { useErrorMessage, useFocusFirstError } from '@/lib/form-errors';
import { keepNewer } from '@/lib/keep-newer';

export function BusinessHours({ business_id }: { business_id: string }) {
  return (
    <BusinessSection business_id={business_id} back="business">
      {(business) => <HoursForm key={business.id} business={business} />}
    </BusinessSection>
  );
}

/** All seven days: a day that was not saved is closed. */
const toForm = (saved: WorkingHour[]): { days: WorkingDay[] } => ({
  days: defaultWorkingWeek().map((suggested) => {
    const { weekday } = suggested;
    const {
      opens_at = null,
      closes_at = null,
      is_closed = true,
    } = saved.length ? (saved.find((day) => day.weekday === weekday) ?? {}) : suggested;
    return { weekday, opens_at, closes_at, is_closed };
  }),
});

type WeekdayKey = keyof Messages['business_hours']['weekday'];

function HoursForm({ business }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('business_hours');
  const tBusiness = useTranslations('business');
  const tValidation = useTranslations('validation');
  const save = useSetWorkingHoursMutation(business.id);
  const errorMessage = useErrorMessage();
  const form = useForm({
    resolver: zodResolver(SetWorkingHoursSchema),
    defaultValues: toForm(business.working_hours),
    shouldFocusError: false,
  });
  const { handleSubmit, watch, setValue, formState } = form;
  const formRef = useFocusFirstError(formState);
  const { errors, isSubmitted, isDirty } = formState;
  // The contract lets a request leave out some fields; the form always has them (see `toForm`).
  const days = watch('days') as WorkingDay[];

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit((week) => {
        const show = keepNewer(form);
        save.mutate(week, { onSuccess: (saved) => show(toForm(saved)) });
      })}
      className="flex flex-col gap-6"
    >
      {business.working_hours.length ? null : <Notice>{t('suggested')}</Notice>}
      <WorkingHoursInput
        value={days}
        onChange={(next) =>
          setValue('days', next, { shouldValidate: isSubmitted, shouldDirty: true })
        }
        weekdayLabel={(weekday) => t(`weekday.${String(weekday) as WeekdayKey}`)}
        opensLabel={t('opens')}
        closesLabel={t('closes')}
        closedLabel={t('closed')}
        errors={days.map((_, i) => (errors.days?.[i] ? tValidation('working_hours') : undefined))}
      />
      <Notice tone="error">{errorMessage(save.error)}</Notice>
      {save.isSuccess && !isDirty ? <Notice tone="success">{tBusiness('saved')}</Notice> : null}
      <Button type="submit" size="l" full disabled={save.isPending}>
        {tBusiness('save')}
      </Button>
    </form>
  );
}
