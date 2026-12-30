import type { BusinessReview } from '../schemas/review';

export interface HealthResponse {
  status: 'ok';
  service: string;
  timestamp: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

/** The reviews of a business for its staff, with the number that waits for a reply. */
export type BusinessReviewPage = Paginated<BusinessReview> & { unanswered: number };

/** Body of every error response of the API. */
export interface ApiError {
  statusCode: number;
  /** Stable, machine-readable reason, for example `VALIDATION_FAILED`. */
  code: string;
  message: string;
  /** Present on validation errors. */
  issues?: { path: (string | number)[]; message: string }[];
}

/** Success messages of requests; each is a key of the `toast` messages. */
export const TOAST_KEYS = [
  'saved',
  'saved_waiting',
  'registered',
  'signed_out',
  'account_deleted',
  'business_created',
  'business_deleted',
  'business_sent',
  'business_hidden',
  'business_shown',
  'business_approved',
  'business_rejected',
  'procedure_created',
  'procedure_deleted',
  'suggestion_sent',
  'employee_created',
  'employee_deleted',
  'invite_created',
  'invite_revoked',
  'client_created',
  'client_deleted',
  'visit_created',
  'visit_saved',
  'visit_completed',
  'visit_no_show',
  'visit_cancelled',
  'admin_invite_created',
  'admin_invite_revoked',
  'admin_removed',
  'admin_joined',
  'joined',
  'favorite_added',
  'favorite_removed',
  'booked',
  'code_sent',
  'review_sent',
  'reply_saved',
  'reply_deleted',
  'image_uploaded',
  'image_deleted',
] as const;

export type ToastKey = (typeof TOAST_KEYS)[number];

/**
 * How the outcome of a mutation is announced. Without any of it a success says "saved" and every
 * failure is told with the translated error code.
 */
export type ToastMeta = {
  /** `false` for none. A function when the answer or the input decides. */
  success?: ToastKey | false | ((data: unknown, variables: unknown) => ToastKey);
  /** A text of the component's own, instead of the key. */
  successMessage?: (variables: unknown) => string;
  /** Error codes that the form shows at a field. */
  fieldCodes?: readonly string[];
  /** Error codes and statuses that the page handles without an error message. */
  silentCodes?: readonly string[];
  silentStatuses?: readonly number[];
  /** A text of the component's own; `undefined` leaves the translated code. */
  errorMessage?: (error: unknown) => string | undefined;
  /** For when the code alone does not tell whether the form shows the error. */
  isAtField?: (error: unknown) => boolean;
};

/** What a component can add to the toast of a hook. */
export type ErrorToastOptions = Pick<ToastMeta, 'errorMessage'>;
