'use client';

import type { OwnedBusinessDetails, StaffAppointment } from '@salonhub/shared';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useProcedureText } from '@/lib/procedure-text';
import { fullName, useVisitText } from '@/lib/visit-text';

export interface DetailsProps {
  /** Label and value; the ones without a value are left out. */
  items: [label: string, value: ReactNode][];
}

export function Details({ items }: DetailsProps) {
  return (
    <dl className="m-0 flex flex-col">
      {items.map(([label, value]) =>
        value ? (
          <div
            key={label}
            className="flex justify-between gap-4 border-b border-border py-3 last:border-b-0"
          >
            <dt className="shrink-0 text-text-secondary">{label}</dt>
            <dd className="m-0 min-w-0 text-right break-words whitespace-pre-line">{value}</dd>
          </div>
        ) : null,
      )}
    </dl>
  );
}

/** A visit that cannot be changed any more. */
export function VisitDetails({
  business,
  visit,
}: {
  business: OwnedBusinessDetails;
  visit: StaffAppointment;
}) {
  const t = useTranslations('appointments');
  const tVisit = useTranslations('visit');
  const text = useVisitText(business);
  const { duration } = useProcedureText(business.currency);
  const { client } = visit;
  return (
    <Details
      items={[
        [t('client'), text.client(client)],
        [tVisit('phone'), client.phone && <a href={`tel:${client.phone}`}>{client.phone}</a>],
        [t('employee'), fullName(visit.employee)],
        [t('procedure'), visit.procedure.name],
        [t('date'), text.range(visit)],
        [tVisit('duration'), duration(visit.duration_min)],
        [t('price'), text.price(visit)],
        [tVisit('comment'), visit.comment],
      ]}
    />
  );
}
