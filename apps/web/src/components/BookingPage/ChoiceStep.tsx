'use client';

import { htmlLang } from '@salonhub/internationalization';
import {
  addMonths,
  type BookingEmployee,
  type BookingOptions,
  type FreeDay,
  isSameMonth,
  mediaUrl,
  startOfMonth,
} from '@salonhub/shared';
import {
  Button,
  Calendar,
  ChoiceCards,
  Notice,
  SlotPicker,
  Typography,
} from '@salonhub/shared/components';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useState, useSyncExternalStore } from 'react';
import { LoadFailed } from '@/components/LoadFailed';
import { groupTimes, isSameClock, isSameInstant } from '@/lib/booking-times';
import { useDateText } from '@/lib/date-text';
import { fullName } from '@/lib/person-name';
import { useProcedureText } from '@/lib/procedure-text';
import { PhoneList } from './BookingSummary';

export interface ChoiceStepProps {
  /** For the button that sends the choice from outside of the form. */
  form_id: string;
  options: BookingOptions;
  employee: BookingEmployee | null;
  onEmployee: (id: string) => void;
  today: string;
  /** The last date that can be booked. */
  last: string;
  month: string;
  onMonth: (month: string) => void;
  /** Free days of the shown month; `undefined` until they are loaded. */
  free: FreeDay[] | undefined;
  is_failed: boolean;
  onRetry: () => void;
  day: string | null;
  /** Free times of the chosen day; `undefined` until they are loaded. */
  times: string[] | undefined;
  onDay: (date: string) => void;
  /** The chosen time, when it is free. */
  starts_at: string | null;
  onTime: (starts_at: string) => void;
  onContinue: () => void;
}

export function ChoiceStep(props: ChoiceStepProps) {
  const { form_id, options, employee, day, times, starts_at, onContinue } = props;
  const t = useTranslations('booking');
  const text = useProcedureText(options.business.currency);
  const { day: dayText } = useDateText();
  const [tried, setTried] = useState(false);
  const { timezone } = options.business;
  const selected = times?.find((time) => starts_at && isSameInstant(time, starts_at)) ?? null;

  return (
    <form
      id={form_id}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        if (starts_at) onContinue();
        // The button is away from the messages, which may be out of the view.
        else {
          const form = event.currentTarget;
          requestAnimationFrame(() =>
            form.querySelector('[role="alert"]:not(:empty)')?.scrollIntoView?.({ block: 'center' }),
          );
        }
      }}
      className="flex flex-col gap-8"
    >
      {/* So that Enter in a choice sends it, although the visible button is outside. */}
      <button type="submit" hidden />
      <ChoiceCards
        label={t('choose_employee')}
        options={options.employees.map((one) => ({
          value: one.id,
          title: fullName(one),
          text: [one.position, `${text.price(one)}, ${text.duration(one.duration_min)}`],
          image: mediaUrl(one.avatar),
        }))}
        value={employee?.id ?? null}
        onChange={props.onEmployee}
        error={tried && !employee ? t('employee_required') : undefined}
        className="sm:grid-cols-2"
      />
      <DayChoice {...props} />
      {employee && day && times ? (
        times.length ? (
          <div className="flex flex-col gap-3 rounded-xl bg-white p-6">
            <SlotPicker
              label={t('choose_time', { date: dayText(day) })}
              groups={groupTimes(times, timezone).map(({ part, slots }) => ({
                label: t(part),
                slots,
              }))}
              value={selected}
              onChange={props.onTime}
            />
            <ZoneNote timezone={timezone} />
          </div>
        ) : (
          <p role="status" className="m-0">
            {t('day_full', { date: dayText(day) })}
          </p>
        )
      ) : null}
      <Notice tone="error">
        {tried && employee && !starts_at ? t('time_required') : undefined}
      </Notice>
    </form>
  );
}

function DayChoice({
  options,
  employee,
  today,
  last,
  month,
  onMonth,
  free,
  is_failed,
  onRetry,
  day,
  onDay,
}: ChoiceStepProps) {
  const t = useTranslations('booking');
  const tFields = useTranslations('fields');
  const locale = useLocale();
  const id = useId();
  const dates = new Set(free?.map(({ date }) => date));
  const is_empty = free && !free.some(({ date }) => isSameMonth(date, month));
  const { phones } = options.business;

  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <Typography variant="title-m" as="h2" id={id}>
        {t('choose_day')}
      </Typography>
      {employee ? null : <Notice>{t('employee_first')}</Notice>}
      <Calendar
        value={day}
        onChange={onDay}
        locale={htmlLang[locale]}
        today={today}
        month={month}
        onMonthChange={onMonth}
        isDisabled={(date) => !dates.has(date)}
        minMonth={today}
        maxMonth={last}
        prevLabel={tFields('previous_month')}
        nextLabel={tFields('next_month')}
        size="l"
        className="rounded-xl bg-white py-6"
      />
      {is_failed ? (
        <LoadFailed text={t('load_failed')} onRetry={onRetry} />
      ) : employee && !free ? (
        <p role="status" className="m-0">
          {t('loading')}
        </p>
      ) : is_empty ? (
        month < startOfMonth(last) ? (
          <div className="flex flex-col items-start gap-3">
            <p role="status" className="m-0">
              {t('month_full')}
            </p>
            <Button variant="primary-outline" onClick={() => onMonth(addMonths(month, 1))}>
              {t('show_next_month')}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p role="status" className="m-0">
              {t(phones.length ? 'last_month_full_call' : 'last_month_full')}
            </p>
            <PhoneList phones={phones} />
          </div>
        )
      ) : null}
    </section>
  );
}

const never = () => () => {};
/** `null` on the server and until hydration. */
const useBrowserZone = () =>
  useSyncExternalStore(
    never,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => null,
  );

function ZoneNote({ timezone }: { timezone: string }) {
  const t = useTranslations('booking');
  const zone = useBrowserZone();
  const [now] = useState(() => new Date());
  if (!zone || isSameClock(zone, timezone, now)) return null;
  return <p className="m-0 text-sm text-text-secondary">{t('time_zone', { zone: timezone })}</p>;
}
