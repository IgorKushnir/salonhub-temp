'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  SetWorkingHoursSchema,
  type OwnedBusinessDetails,
  type WorkingHour,
} from '@salonhub/shared';
import { Button, Notice, type WorkingDay, Panel } from '@salonhub/shared/components';
import { useSetWorkingHoursMutation } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { PageActions } from '@/components/PageSlots';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { BusinessSection } from '@/components/BusinessSection';
import { WeekField } from '@/components/WeekField';
import { useFocusFirstError } from '@/lib/form-errors';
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
  const formId = useId();
  const save = useSetWorkingHoursMutation(business.id);
  const form = useForm({
    resolver: zodResolver(SetWorkingHoursSchema),
    defaultValues: toForm(business.working_hours),
    shouldFocusError: false,
  });
  const { handleSubmit, watch, setValue, formState } = form;
  const formRef = useFocusFirstError(formState);
  const { errors, isSubmitted } = formState;
  // The contract lets a request leave out some fields; the form always has them (see `toForm`).
  const days = watch('days') as WorkingDay[];

  return (
    <form
      id={formId}
      ref={formRef}
      noValidate
      onSubmit={handleSubmit((week) => {
        const show = keepNewer(form);
        save.mutate(week, { onSuccess: (saved) => show(toForm(saved)) });
      })}
      className="flex flex-col"
    >
      <Panel className="flex flex-col gap-6">
        {business.working_hours.length ? null : <Notice>{t('suggested')}</Notice>}
        <WeekField
          value={days}
          onChange={(next) =>
            setValue('days', next, { shouldValidate: isSubmitted, shouldDirty: true })
          }
          isInvalid={(i) => Boolean(errors.days?.[i])}
        />
      </Panel>
      <PageActions>
        <Button type="submit" form={formId} size="l" disabled={save.isPending}>
          {tBusiness('save')}
        </Button>
      </PageActions>
    </form>
  );
}
