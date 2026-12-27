'use client';

import type { ComponentType, ReactNode } from 'react';
import { InfoCard, type InfoCardLinkProps, type InfoCardProps } from '../InfoCard';

export interface ReminderHomeCardProps<H = string> extends Omit<InfoCardProps<H>, 'children'> {
  /** Whether reminders are switched on. */
  enabled: boolean;
  /** Text when reminders are on, for example "One reminder: 4 hours before the visit". */
  onText: ReactNode;
  /** Text when reminders are switched off. */
  offText: ReactNode;
  linkComponent?: ComponentType<InfoCardLinkProps<H>>;
}

/** The business home page card for the visit reminders: shows whether they are on and the first one. */
export function ReminderHomeCard<H = string>({
  enabled,
  onText,
  offText,
  ...card
}: ReminderHomeCardProps<H>) {
  return <InfoCard<H> {...card}>{enabled ? onText : offText}</InfoCard>;
}
