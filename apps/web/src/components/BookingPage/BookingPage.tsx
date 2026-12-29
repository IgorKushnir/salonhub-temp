'use client';

import {
  type BookingOptions,
  type ClientAppointment,
  instantToLocal,
  startOfMonth,
} from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { Button, Icon, Notice, Typography } from '@salonhub/shared/components';
import {
  type BookedProcedure,
  isTimeTaken,
  useBookMutation,
  useFreeTimesQuery,
  useGuestBookMutation,
} from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { LoadFailed } from '@/components/LoadFailed';
import { Link, useRouter } from '@/i18n/navigation';
import { type BookingAddress, readBooking, writeBooking } from '@/lib/booking-address';
import { isSameInstant, lastDate, monthPeriod } from '@/lib/booking-times';
import { fullName } from '@/lib/person-name';
import { useSingleRequest } from '@/lib/single-request';
import { useNow } from '@/lib/use-now';
import { BookingSummary } from './BookingSummary';
import { ChoiceStep } from './ChoiceStep';
import { Confirmation } from './Confirmation';
import { ContactStep } from './ContactStep';
import { type GuestData, NO_GUEST } from './GuestBooking';

/** Answers after which the shown choice is out of date. */
const OUTDATED: (string | null)[] = [
  'NOT_FOUND',
  'EMPLOYEE_NOT_AVAILABLE',
  'PROCEDURE_NOT_AVAILABLE',
  'PROCEDURE_NOT_PERFORMED',
];

/**
 * Employee, day and time, then the contacts, then the confirmation. The choice is in the address;
 * what a guest types is only in memory, so it survives the way back to another time.
 */
export function BookingPage({ options }: { options: BookingOptions }) {
  const t = useTranslations('booking');
  const router = useRouter();
  const { business, procedure, employees } = options;
  const { timezone } = business;
  const now = useNow();
  const current_date = instantToLocal(now, timezone).date;
  /** Of the form of the choice: its button is in the summary, outside of it. */
  const form_id = useId();
  const [today, setToday] = useState(current_date);
  const last = lastDate(today, options.booking_max_horizon_days);

  const address = readBooking(useSearchParams(), employees);
  /** The choice at this moment. An answer can arrive long after the render that asked for it. */
  const latest = () => readBooking(new URLSearchParams(window.location.search), employees);
  const go = (changes: Partial<BookingAddress>, method: 'push' | 'replace' = 'replace') =>
    window.history[`${method}State`](
      null,
      '',
      window.location.pathname + writeBooking({ ...latest(), ...changes }),
    );

  const [guest, setGuest] = useState<GuestData>(NO_GUEST);
  const [booked, setBooked] = useState<ClientAppointment | null>(null);
  /** The visit booked last: its time in an earlier address is no choice any more. */
  const [done, setDone] = useState<string | null>(null);
  /** A time the API refused, also when the list still contains it. */
  const [refused, setRefused] = useState<string | null>(null);
  const [is_other_employee, setOtherEmployee] = useState(false);

  const employee = employees.find(({ id }) => id === address.employee_id) ?? null;
  const starts_at = address.starts_at === done ? null : address.starts_at;
  const is_contacts = address.is_contacts && starts_at !== null;
  // A new day loads other free times, which would close the form that is being filled in.
  if (today !== current_date && !is_contacts) setToday(current_date);
  const [picked_day, setPickedDay] = useState<string | null>(null);
  const day = starts_at ? instantToLocal(starts_at, timezone).date : picked_day;
  const [month, setMonth] = useState(() =>
    startOfMonth(day && day >= today && day <= last ? day : today),
  );

  const booked_procedure: BookedProcedure = { slug: business.slug, procedure_id: procedure.id };
  const live = { is_live: !is_contacts && !booked };
  const periodOf = (date: string | null) => {
    const period = date && employee ? monthPeriod(date, today, last) : null;
    return period && { employee_id: employee!.id, ...period };
  };
  const day_period = periodOf(day);
  const of_month = useFreeTimesQuery(booked_procedure, periodOf(month), live);
  const of_day = useFreeTimesQuery(booked_procedure, day_period, live);

  const times = of_day.data?.find(({ date }) => date === day)?.starts_at ?? [];
  const isTaken = () => {
    if (!starts_at) return false;
    // A date before today or after the last one is never loaded.
    if (starts_at === refused || !day_period || day! < today || day! > last) return true;
    return of_day.data ? !times.some((time) => isSameInstant(time, starts_at)) : false;
  };
  const is_taken = isTaken();
  const is_free = starts_at !== null && !is_taken && of_day.data !== undefined;

  // The contacts are only for a time that can be booked.
  const is_returned = is_contacts && is_taken && !booked;
  useEffect(() => {
    if (is_returned) go({ is_contacts: false });
  });

  // "Back" after a booking starts another one.
  useEffect(() => {
    if (!booked) return;
    const leave = () => setBooked(null);
    window.addEventListener('popstate', leave);
    return () => window.removeEventListener('popstate', leave);
  }, [booked]);

  const retry = () => {
    for (const query of [of_month, of_day]) if (query.isError) void query.refetch();
  };
  const is_failed = [of_month, of_day].some((query) => query.isError && !query.data);

  function onBooked(visit: ClientAppointment) {
    setBooked(visit);
    setDone(starts_at);
    setPickedDay(null);
    setGuest(NO_GUEST);
    go({ starts_at: null, is_contacts: false });
  }

  function onRefused(error: unknown, forget: () => void) {
    if (isTimeTaken(error)) {
      const { employee_id, starts_at: chosen } = latest();
      // Otherwise the client has chosen something else in the meantime.
      if (employee_id === address.employee_id && chosen === starts_at) {
        setRefused(starts_at);
        go({ is_contacts: false });
      } else forget();
    } else if (error instanceof ApiError && OUTDATED.includes(error.code)) {
      go({ is_contacts: false });
      router.refresh();
    }
  }

  // They live here and not in the contact step: the answer counts also after the client has left it.
  const by_account = useBookMutation(booked_procedure, {
    errorMessage: (error) =>
      error instanceof ApiError && error.isUnauthorized ? t('session_over') : undefined,
  });
  const by_guest = useGuestBookMutation(booked_procedure);
  const sendByAccount = useSingleRequest(by_account);
  const sendByGuest = useSingleRequest(by_guest);
  /** The chosen visit. */
  const visit = () => ({
    business_id: business.id,
    employee_id: employee!.id,
    procedure_id: procedure.id,
    starts_at: starts_at!,
  });
  const answersOf = ({ reset }: { reset: () => void }) => ({
    onSuccess: onBooked,
    onError: (error: unknown) => onRefused(error, reset),
  });
  const forgetErrors = () => {
    for (const booking of [by_account, by_guest]) if (booking.isError) booking.reset();
  };

  if (booked) return <Confirmation options={options} visit={booked} />;

  // A refused request is told by its toast. This is for a time that loaded data shows as taken.
  const notice =
    is_taken && starts_at !== refused
      ? is_other_employee && employee
        ? t('not_free_with', { name: fullName(employee) })
        : t('taken')
      : undefined;

  return (
    <div className="bg-surface-page">
      <main className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-8">
        <header className="flex flex-col items-start gap-3">
          <Link
            href={{ pathname: '/business/[slug]', params: { slug: business.slug } }}
            className="inline-flex items-center gap-2 text-text-primary"
          >
            <Icon name="arrow-left" />
            {business.name}
          </Link>
          <Typography variant="title-xl" className="break-words">
            {t('title', { procedure: procedure.name })}
          </Typography>
        </header>
        <div className="grid items-start gap-8 lg:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-8 lg:col-span-2">
            {is_contacts && !is_taken ? (
              is_free ? (
                <ContactStep
                  options={options}
                  by_account={{
                    error: by_account.error,
                    is_pending: by_account.isPending,
                    send: () => sendByAccount(visit(), answersOf(by_account)),
                  }}
                  by_guest={{
                    error: by_guest.error,
                    is_pending: by_guest.isPending,
                    send: (contact) => sendByGuest({ ...visit(), ...contact }, answersOf(by_guest)),
                  }}
                  onForgetErrors={forgetErrors}
                  address={writeBooking(address)}
                  guest={guest}
                  onGuestChange={(changes) => setGuest((saved) => ({ ...saved, ...changes }))}
                  onBack={() => go({ is_contacts: false })}
                />
              ) : of_day.isError ? (
                <LoadFailed text={t('load_failed')} onRetry={retry} />
              ) : (
                <p role="status" className="m-0">
                  {t('loading')}
                </p>
              )
            ) : (
              <>
                <Notice tone="error">{notice}</Notice>
                <ChoiceStep
                  form_id={form_id}
                  options={options}
                  employee={employee}
                  onEmployee={(employee_id) => {
                    setOtherEmployee(true);
                    setRefused(null);
                    go({ employee_id, starts_at, is_contacts: false });
                  }}
                  today={today}
                  last={last}
                  month={month}
                  onMonth={setMonth}
                  free={of_month.data}
                  is_failed={is_failed}
                  onRetry={retry}
                  day={day}
                  times={of_day.data && times}
                  onDay={(date) => {
                    setPickedDay(date);
                    setMonth(startOfMonth(date));
                    go({ starts_at: null, is_contacts: false });
                  }}
                  starts_at={is_free ? starts_at : null}
                  onTime={(time) => {
                    setOtherEmployee(false);
                    setRefused(null);
                    setDone(null);
                    go({ starts_at: new Date(time).toISOString(), is_contacts: false });
                  }}
                  onContinue={() => {
                    forgetErrors();
                    go({ is_contacts: true }, 'push');
                  }}
                />
              </>
            )}
          </div>
          <aside className="min-w-0 lg:sticky lg:top-22">
            <BookingSummary
              options={options}
              employee={employee}
              starts_at={is_free ? starts_at : null}
              action={
                is_contacts && !is_taken ? null : (
                  <Button type="submit" form={form_id} size="l" full>
                    {t('continue')}
                  </Button>
                )
              }
            />
          </aside>
        </div>
      </main>
    </div>
  );
}
