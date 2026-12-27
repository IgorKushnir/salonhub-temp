'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type Business,
  type BookingSettingsFormInput,
  type BookingSettingsFormOutput,
  BookingSettingsFormSchema,
  OTHER_LEAD,
  type OwnedBusinessDetails,
} from '@salonhub/shared';
import { Button, Field, Notice, RadioGroup, Select, Panel } from '@salonhub/shared/components';
import { useUpdateBusinessMutation } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { PageActions } from '@/components/PageSlots';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { BusinessSection } from '@/components/BusinessSection';
import { HORIZONS, useBookingText } from '@/lib/booking-text';
import { useFocusFirstError } from '@/lib/form-errors';
import { keepNewer } from '@/lib/keep-newer';

export function BookingSettings({ business_id }: { business_id: string }) {
  return (
    <BusinessSection business_id={business_id} back="business" managersOnly>
      {(business) => <SettingsForm key={business.id} business={business} />}
    </BusinessSection>
  );
}

const LEADS = ['60', '180', '360'] as const;
const OTHER_LEADS = [0, 15, 30, 120, 240, 300, 480, 720, 1440, 2880, 4320].map(String);

function toForm({
  booking_min_lead_minutes,
  booking_max_horizon_days,
}: Business): BookingSettingsFormInput {
  const lead = String(booking_min_lead_minutes);
  const listed = LEADS.some((value) => value === lead);
  return {
    lead: listed ? lead : OTHER_LEAD,
    other_lead: listed ? '' : lead,
    horizon: String(booking_max_horizon_days),
  };
}

/** The options with the stored value, when it is not one of them. */
const withStored = (options: readonly string[], stored: string) =>
  !stored || options.includes(stored)
    ? [...options]
    : [...options, stored].sort((a, b) => Number(a) - Number(b));

function SettingsForm({ business }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('booking_settings');
  const tBusiness = useTranslations('business');
  const text = useBookingText(business);
  const formId = useId();
  const save = useUpdateBusinessMutation(business.id, { success: 'saved' });
  const stored = toForm(business);
  const form = useForm<BookingSettingsFormInput, unknown, BookingSettingsFormOutput>({
    resolver: zodResolver(BookingSettingsFormSchema),
    defaultValues: stored,
    shouldFocusError: false,
  });
  const { handleSubmit, watch, setValue, formState } = form;
  const formRef = useFocusFirstError(formState);
  const { errors, isSubmitted } = formState;
  const change = { shouldValidate: isSubmitted, shouldDirty: true };
  const [lead, other_lead, horizon] = watch(['lead', 'other_lead', 'horizon']);

  return (
    <form
      id={formId}
      ref={formRef}
      noValidate
      onSubmit={handleSubmit((input) => {
        const show = keepNewer(form);
        save.mutate(input, { onSuccess: (saved) => show(toForm(saved)) });
      })}
      className="flex flex-col"
    >
      <Panel className="flex flex-col gap-6">
        <Notice>{t('staff')}</Notice>
        <RadioGroup
          label={t('lead')}
          options={[
            ...LEADS.map((value) => ({
              value,
              label: text.lead(Number(value)),
              description: t(`lead_hint.${value}`),
            })),
            { value: OTHER_LEAD, label: t('other') },
          ]}
          value={lead}
          onChange={(value) => setValue('lead', value, change)}
        />
        {lead === OTHER_LEAD ? (
          <Field
            htmlFor="booking-other-lead"
            label={t('other_lead')}
            error={errors.other_lead ? t('other_required') : undefined}
          >
            <Select
              aria-label={t('other_lead')}
              placeholder={t('choose')}
              options={withStored(OTHER_LEADS, stored.other_lead).map((value) => ({
                value,
                label: text.lead(Number(value)),
              }))}
              value={other_lead || null}
              onChange={(value) => setValue('other_lead', value, change)}
            />
          </Field>
        ) : null}
        <RadioGroup
          label={t('horizon')}
          options={withStored(HORIZONS, stored.horizon).map((value) => ({
            value,
            label: text.horizon(Number(value)),
          }))}
          value={horizon}
          onChange={(value) => setValue('horizon', value, change)}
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
