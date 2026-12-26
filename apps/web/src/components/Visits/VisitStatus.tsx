'use client';

import type { AppointmentStatus } from '@salonhub/shared';
import { Badge, type BadgeTone } from '@salonhub/shared/components';
import { useTranslations } from 'next-intl';

const TONES: Record<AppointmentStatus, BadgeTone> = {
  SCHEDULED: 'success',
  COMPLETED: 'primary',
  CANCELLED: 'neutral',
  NO_SHOW: 'danger',
};

export function VisitStatus({ status }: { status: AppointmentStatus }) {
  const t = useTranslations('appointments');
  return <Badge tone={TONES[status]}>{t(`status.${status}`)}</Badge>;
}
