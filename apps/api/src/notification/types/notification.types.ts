import type { NotificationTemplate } from '@salonhub/shared';
import type {
  Appointment,
  Business,
  Client,
  Notification,
  ReminderSettings,
  User,
} from '../../database/entities';

export interface NotificationRecipient {
  user: User | null;
  phone: string | null;
  email: string | null;
}

export interface NotificationSubject {
  appointment: Appointment;
  business: Business;
  client: Client;
}

/** Delivers one message. Throwing marks the attempt as failed. */
export type Sender = (notification: Notification, text: string) => Promise<void>;

export type Messages = {
  Notifications: Record<NotificationTemplate, string>;
  Sms: { code: string };
};

export interface NotificationContext extends NotificationSubject {
  settings: ReminderSettings;
}
