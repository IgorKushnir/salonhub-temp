'use client';

import type { BookingOptions, CreateGuestAppointmentInput } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { Button, Notice, Typography } from '@salonhub/shared/components';
import { useMeQuery } from '@salonhub/shared/queries';
import { useLocale, useTranslations } from 'next-intl';
import { LoadFailed } from '@/components/LoadFailed';
import { getPathname, Link } from '@/i18n/navigation';
import { useErrorMessage } from '@/lib/form-errors';
import { fullName } from '@/lib/person-name';
import { useSignedIn } from '@/lib/session';
import { GuestBooking, type GuestData } from './GuestBooking';
import { StepHeading } from './StepHeading';

/** A way to book the chosen visit. */
interface Booking<Send> {
  /** Why the last try failed. */
  error: Error | null;
  is_pending: boolean;
  send: Send;
}

export interface ContactStepProps {
  options: BookingOptions;
  by_account: Booking<() => void>;
  by_guest: Booking<
    (
      guest: Pick<CreateGuestAppointmentInput, 'first_name' | 'last_name' | 'phone' | 'code'>,
    ) => void
  >;
  /** What was entered has changed, so the refusal of the earlier values says nothing. */
  onForgetErrors: () => void;
  /** Query of this step, to return to after signing in. */
  address: string;
  guest: GuestData;
  onGuestChange: (changes: Partial<GuestData>) => void;
  onBack: () => void;
}

/** Who comes: the signed-in client, or a visitor who signs in or confirms a phone. */
export function ContactStep(props: ContactStepProps) {
  const { options, by_account, onBack } = props;
  const t = useTranslations('booking');
  const signed_in = useSignedIn();
  const is_session_over = by_account.error instanceof ApiError && by_account.error.isUnauthorized;
  const errorMessage = useErrorMessage();

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StepHeading>{t('contacts')}</StepHeading>
        <Button variant="ghost" onClick={onBack}>
          {t('change_time')}
        </Button>
      </div>
      {signed_in ? (
        <SignedIn
          error={errorMessage(by_account.error)}
          is_pending={by_account.is_pending}
          onConfirm={by_account.send}
        />
      ) : signed_in === false ? (
        <>
          <Notice tone="error">{is_session_over ? t('session_over') : undefined}</Notice>
          <SignInLinks options={options} address={props.address} />
          {options.guest_booking ? <GuestBooking {...props} /> : null}
        </>
      ) : null}
    </section>
  );
}

function SignedIn({
  error,
  is_pending,
  onConfirm,
}: {
  error: string | undefined;
  is_pending: boolean;
  onConfirm: () => void;
}) {
  const t = useTranslations('booking');
  const me = useMeQuery();
  if (me.isError && !me.data) return <LoadFailed onRetry={() => void me.refetch()} />;
  if (!me.data) {
    return (
      <p role="status" className="m-0">
        {t('loading_contacts')}
      </p>
    );
  }
  const { phone, email } = me.data;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 rounded-xl border border-border bg-white p-6">
        <p className="m-0 text-sm text-text-secondary">{t('your_contacts')}</p>
        <p className="m-0 font-semibold break-words">{fullName(me.data)}</p>
        {phone ? <p className="m-0">{phone}</p> : null}
        {email ? <p className="m-0 break-words">{email}</p> : null}
      </div>
      <Notice tone="error">{error}</Notice>
      <Button size="l" full disabled={is_pending} onClick={onConfirm}>
        {t('confirm')}
      </Button>
    </div>
  );
}

const linkStyle =
  'inline-flex min-h-12 items-center rounded-lg border border-primary px-6 py-2 text-primary transition-colors duration-200 hover:bg-primary-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

function SignInLinks({ options, address }: Pick<ContactStepProps, 'options' | 'address'>) {
  const t = useTranslations('booking');
  const locale = useLocale();
  const params = { slug: options.business.slug, procedure_id: options.procedure.id };
  const href = { pathname: '/business/[slug]/book/[procedure_id]' as const, params };
  // Whatever way they sign in, they return to this step with the same choice.
  const query = { redirect: getPathname({ locale, href }) + address };
  return (
    <div className="flex flex-col gap-3">
      <Typography variant="title-m">{t('with_account')}</Typography>
      <p className="m-0 text-text-secondary">{t('with_account_text')}</p>
      <div className="flex flex-wrap gap-3">
        <Link href={{ pathname: '/login', query }} className={linkStyle}>
          {t('log_in')}
        </Link>
        <Link href={{ pathname: '/registration', query }} className={linkStyle}>
          {t('register')}
        </Link>
      </div>
    </div>
  );
}
