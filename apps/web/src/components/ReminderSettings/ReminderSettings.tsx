'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  minutesToOffset,
  type ReminderFormInput,
  type ReminderFormOutput,
  ReminderFormSchema,
  type ReminderPageChannel,
  reminderFormToSettings,
} from '@salonhub/shared';
import {
  Button,
  ChannelCheckboxes,
  Notice,
  ReminderOffsetRows,
  Switch,
  TeamCopyCheckboxes,
  Typography,
  Panel,
} from '@salonhub/shared/components';
import {
  type ReminderSettingsView,
  useReminderChannelsQuery,
  useReminderSettingsQuery,
  useSaveReminderSettingsMutation,
} from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { PageActions } from '@/components/PageSlots';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { BusinessSection } from '@/components/BusinessSection';
import { LoadFailed } from '@/components/LoadFailed';
import { keepNewer } from '@/lib/keep-newer';

/** The visit reminders page: reminders, channels and team copies. Owner and managers only. */
export function ReminderSettings({ business_id }: { business_id: string }) {
  return (
    <BusinessSection business_id={business_id} back="business" managersOnly>
      {(business) => <Loaded key={business.id} business_id={business.id} />}
    </BusinessSection>
  );
}

function Loaded({ business_id }: { business_id: string }) {
  const settings = useReminderSettingsQuery(business_id);
  const channels = useReminderChannelsQuery(business_id);
  if (settings.isError || channels.isError) {
    return (
      <LoadFailed
        onRetry={() => {
          void settings.refetch();
          void channels.refetch();
        }}
      />
    );
  }
  if (!settings.data || !channels.data) return null;
  return <Form business_id={business_id} saved={settings.data} available={channels.data} />;
}

/** The form that the saved values fill. Mounted once they are loaded. */
const toForm = (saved: ReminderSettingsView): ReminderFormInput => ({
  reminders: saved.offsets.map(minutesToOffset),
  channels: saved.channels,
  copy_to_roles: saved.copy_to_roles,
});

function Form({
  business_id,
  saved,
  available,
}: {
  business_id: string;
  saved: ReminderSettingsView;
  available: ReminderPageChannel[];
}) {
  const t = useTranslations('appointment_reminders');
  const formId = useId();
  const save = useSaveReminderSettingsMutation(business_id);
  const form = useForm<ReminderFormInput, unknown, ReminderFormOutput>({
    resolver: zodResolver(ReminderFormSchema),
    defaultValues: toForm(saved),
    shouldFocusError: false,
  });
  const { handleSubmit, watch, setValue, formState } = form;
  const { errors, isSubmitted } = formState;
  const change = { shouldDirty: true, shouldValidate: isSubmitted };
  const reminders = watch('reminders');
  const channels = watch('channels');
  const copy = watch('copy_to_roles');
  const on = reminders.length > 0;

  const switchOn = (next: boolean) =>
    setValue('reminders', next ? [{ amount: 4, unit: 'HOURS' }] : [], change);

  const amountError = (index: number): string | undefined => {
    const message = errors.reminders?.[index]?.amount?.message;
    if (!message) return undefined;
    if (message === 'TOO_LONG') return t('too_long');
    if (message === 'DUPLICATE') return t('duplicate');
    return t('amount_invalid');
  };
  const channelError =
    errors.channels?.message === 'CHANNEL_REQUIRED' ? t('channel_required') : undefined;

  return (
    <form
      id={formId}
      noValidate
      onSubmit={handleSubmit((input) => {
        const show = keepNewer(form);
        save.mutate(reminderFormToSettings(input), { onSuccess: (done) => show(toForm(done)) });
      })}
      className="flex flex-col"
    >
      <Panel className="flex flex-col gap-8">
        <Typography variant="paragraph-m" className="text-text-secondary">
          {t('intro')}
        </Typography>
        <Switch checked={on} onChange={switchOn}>
          {t('switch')}
        </Switch>
        {on ? (
          <>
            <ReminderOffsetRows
              id="reminder"
              value={reminders}
              max={3}
              errors={reminders.map((_, index) => amountError(index))}
              onChange={(rows) => setValue('reminders', rows, change)}
              labels={{
                amount: t('amount'),
                unit: t('unit'),
                add: t('add'),
                remove: (position) => t('remove', { position }),
                units: {
                  MINUTES: t('unit_names.MINUTES'),
                  HOURS: t('unit_names.HOURS'),
                  DAYS: t('unit_names.DAYS'),
                },
                full: t('full'),
              }}
            />
            <section className="flex flex-col gap-3">
              <Typography variant="title-s" as="h2">
                {t('channels')}
              </Typography>
              <Typography variant="paragraph-m" className="text-text-secondary">
                {t('channels_hint')}
              </Typography>
              <ChannelCheckboxes
                value={channels}
                available={available}
                onChange={(next) => setValue('channels', next, change)}
                labels={{
                  all: t('all_channels'),
                  EMAIL: t('EMAIL'),
                  SMS: t('SMS'),
                  unavailable: t('unavailable'),
                }}
              />
              {channelError ? <Notice tone="error">{channelError}</Notice> : null}
            </section>
            <section className="flex flex-col gap-3">
              <Typography variant="title-s" as="h2">
                {t('copy')}
              </Typography>
              <Typography variant="paragraph-m" className="text-text-secondary">
                {t('copy_hint')}
              </Typography>
              <TeamCopyCheckboxes
                value={copy}
                onChange={(next) => setValue('copy_to_roles', next, change)}
                labels={{
                  sendAll: t('send_all'),
                  OWNER: t('OWNER'),
                  MANAGER: t('MANAGER'),
                  EMPLOYEE: t('EMPLOYEE'),
                }}
              />
            </section>
          </>
        ) : null}
      </Panel>
      <PageActions>
        <Button type="submit" form={formId} size="l" disabled={save.isPending}>
          {save.isPending ? t('saving') : t('save')}
        </Button>
      </PageActions>
    </form>
  );
}
