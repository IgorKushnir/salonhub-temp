'use client';

import { ApiError } from '@salonhub/shared/api';
import { Notice } from '@salonhub/shared/components';
import { LoadFailed } from '@/components/LoadFailed';
import { useErrorMessage } from '@/lib/form-errors';
import { isMissing } from '@/lib/is-missing';

export const isInviteInvalid = (error: unknown) =>
  isMissing(error) || (error instanceof ApiError && error.code === 'INVITE_NOT_VALID');

export interface InviteFailedProps {
  error: unknown;
  /** Shown when the link is used, revoked, expired or unknown: trying again would not help. */
  notValid: string;
  onRetry: () => void;
}

/** Why an invite cannot be shown. */
export function InviteFailed({ error, notValid, onRetry }: InviteFailedProps) {
  const errorMessage = useErrorMessage();
  if (isInviteInvalid(error)) return <Notice tone="error">{notValid}</Notice>;
  const limited = error instanceof ApiError && error.status === 429;
  return <LoadFailed text={limited ? errorMessage(error) : undefined} onRetry={onRetry} />;
}
