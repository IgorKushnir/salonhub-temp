'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  SetWorkingHoursSchema,
  type OwnedBusinessDetails,
  type WorkingHour,
} from '@salonhub/shared';
import { Button, Notice, type WorkingDay } from '@salonhub/shared/components';
import { useSetWorkingHoursMutation } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { BusinessSection } from '@/components/BusinessSection';
import { WeekField } from '@/components/WeekField';
import { useErrorMessage, useFocusFirstError } from '@/lib/form-errors';
import { keepNewer } from '@/lib/keep-newer';
import { toWeek } from '@/lib/week';

export function BusinessHours({ business_id }: { business_id: string }) {
  return (
    <BusinessSection business_id={business_id} back="business" managersOnly>
      {(business) => <HoursForm key={business.id} business={business} />}
    </BusinessSection>
  );
}

const toForm = (saved: WorkingHour[]) => ({ days: toWeek(saved) });

function HoursForm({ business }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('business_hours');
  const tBusiness = useTranslations('business');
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
      <WeekField
        value={days}
        onChange={(next) =>
          setValue('days', next, { shouldValidate: isSubmitted, shouldDirty: true })
        }
        isInvalid={(i) => Boolean(errors.days?.[i])}
      />
      <Notice tone="error">{errorMessage(save.error)}</Notice>
      {save.isSuccess && !isDirty ? <Notice tone="success">{tBusiness('saved')}</Notice> : null}
      <Button type="submit" size="l" full disabled={save.isPending}>
        {tBusiness('save')}
      </Button>
    </form>
  );
}
