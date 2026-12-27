'use client';

import {
  type BookingEmployee,
  type BookingOptions,
  instantToLocal,
  localizeName,
  mediaUrl,
} from '@salonhub/shared';
import { CoverImage, Icon, Typography } from '@salonhub/shared/components';
import { useLocale, useTranslations } from 'next-intl';
import { type ReactNode, useId } from 'react';
import { useDateText } from '@/lib/date-text';
import { fullName } from '@/lib/person-name';
import { useProcedureText } from '@/lib/procedure-text';

export type Terms = Pick<BookingEmployee, 'price' | 'price_type' | 'duration_min'>;

/** What can be said about the price before an employee is chosen: `null` when it depends on them. */
function commonPrice(employees: BookingEmployee[]): Pick<Terms, 'price' | 'price_type'> | null {
  const [first, ...others] = employees;
  if (!first || others.every((o) => o.price === first.price && o.price_type === first.price_type)) {
    return first ?? null;
  }
  const prices = employees.map(({ price }) => price);
  if (prices.includes(null)) return null;
  return { price: Math.min(...prices.map(Number)), price_type: 'FROM' };
}

/** The same for the duration. */
const commonDuration = (employees: BookingEmployee[]) =>
  new Set(employees.map(({ duration_min }) => duration_min)).size === 1
    ? employees[0]!.duration_min
    : null;

export function PhoneList({ phones }: Pick<BookingOptions['business'], 'phones'>) {
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0">
      {phones.map(({ number, label }) => (
        <li key={number} className="break-words">
          <a href={`tel:${number}`}>{number}</a>
          {label ? ` ${label}` : null}
        </li>
      ))}
    </ul>
  );
}

export interface BookingSummaryProps {
  options: BookingOptions;
  employee: BookingEmployee | null;
  starts_at: string | null;
  /** Those of a booked visit. Otherwise they come from the employee. */
  terms?: Terms;
  /** Button of the current step. */
  action?: ReactNode;
}

/** The visit as it is chosen so far. */
export function BookingSummary({
  options,
  employee,
  starts_at,
  terms,
  action,
}: BookingSummaryProps) {
  const t = useTranslations('booking');
  const tFields = useTranslations('fields');
  const locale = useLocale();
  const id = useId();
  const text = useProcedureText(options.business.currency);
  const { day } = useDateText();
  const { business, procedure, employees } = options;
  const { address, city, district } = business.location;
  const price = terms ?? employee ?? commonPrice(employees);
  const minutes = (terms ?? employee)?.duration_min ?? commonDuration(employees);
  const place = [address, district && localizeName(district.name, locale)]
    .concat(localizeName(city.name, locale))
    .filter(Boolean)
    .join(', ');

  const start = starts_at && instantToLocal(starts_at, business.timezone);
  const end =
    starts_at && minutes
      ? instantToLocal(new Date(Date.parse(starts_at) + minutes * 60_000), business.timezone)
      : null;

  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 rounded-xl bg-white p-6">
      <Typography variant="title-l" id={id} className="sr-only">
        {t('summary')}
      </Typography>
      <div className="flex items-center gap-3">
        <CoverImage
          src={mediaUrl(business.logo)}
          name={business.name}
          className="size-14 shrink-0 rounded-lg"
        />
        <div className="min-w-0">
          <p className="m-0 font-semibold break-words">{business.name}</p>
          <address className="text-sm break-words text-text-secondary not-italic">{place}</address>
        </div>
      </div>
      <dl className="m-0 flex flex-col gap-3">
        {business.phones.length ? (
          <div className="border-y border-border py-3">
            <dt className="sr-only">{tFields('phones')}</dt>
            <dd className="m-0 flex gap-2 break-words">
              <Icon name="phone" />
              <PhoneList phones={business.phones} />
            </dd>
          </div>
        ) : null}
        <Row label={t('procedure')} hiddenLabel>
          <span className="flex justify-between gap-4 font-semibold">
            <span className="min-w-0">{procedure.name}</span>
            <span className="shrink-0 text-right">
              {price ? text.price(price) : t('price_by_employee')}
            </span>
          </span>
        </Row>
        {employee ? <Row label={t('employee')}>{fullName(employee)}</Row> : null}
        {start ? (
          <Row label={t('date_time')}>
            {day(start.date)}
            <span className="block">
              {start.time}
              {end ? `–${end.time}` : null}
            </span>
          </Row>
        ) : null}
        {minutes ? <Row label={t('duration')}>{text.duration(minutes)}</Row> : null}
      </dl>
      {action}
    </section>
  );
}

function Row({
  label,
  hiddenLabel = false,
  children,
}: {
  label: string;
  hiddenLabel?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <dt className={hiddenLabel ? 'sr-only' : 'text-sm text-text-secondary'}>{label}</dt>
      <dd className="m-0 break-words">{children}</dd>
    </div>
  );
}
