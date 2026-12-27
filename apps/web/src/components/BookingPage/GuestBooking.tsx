'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  GuestContactFormSchema,
  type GuestContactFormInput,
  type GuestContactFormOutput,
  OTP_RESEND_SECONDS,
  OtpFormSchema,
  type OtpFormInput,
} from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import {
  Button,
  Input,
  Notice,
  OtpInput,
  PhoneInput,
  Typography,
} from '@salonhub/shared/components';
import { useGuestCodeMutation } from '@salonhub/shared/queries';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useErrorMessage, useFieldError } from '@/lib/form-errors';
import { useSingleRequest } from '@/lib/single-request';
import type { ContactStepProps } from './ContactStep';

/** What a guest has typed. It stays in the memory of the page: never in the address or storage. */
export interface GuestData {
  first_name: string;
  last_name: string;
  phone: string;
  code: string;
  /** The phone that has got a code. */
  sent_to: string | null;
  /** When another code can be requested, in milliseconds. */
  resend_at: number;
  is_code_step: boolean;
}
export const NO_GUEST: GuestData = {
  first_name: '',
  last_name: '',
  phone: '',
  code: '',
  sent_to: null,
  resend_at: 0,
  is_code_step: false,
};

/** Seconds until a new code, when one was sent a short time ago. */
function retryAfter(error: unknown): number | null {
  if (!(error instanceof ApiError) || error.code !== 'CODE_ALREADY_SENT') return null;
  const seconds = (error.data as { retry_after_seconds?: unknown } | null)?.retry_after_seconds;
  return typeof seconds === 'number' ? seconds : OTP_RESEND_SECONDS;
}

type Contact = Pick<GuestData, 'first_name' | 'last_name' | 'phone'>;

/** Name and phone first, then the code from the message. */
export function GuestBooking(props: ContactStepProps) {
  const { guest, onGuestChange } = props;
  const t = useTranslations('booking');
  const locale = useLocale();
  const request = useGuestCodeMutation();
  const sendRequest = useSingleRequest(request);

  function requestCode(contact: Contact) {
    const sent = (seconds: number) => ({
      ...contact,
      sent_to: contact.phone,
      resend_at: Date.now() + seconds * 1000,
      is_code_step: true,
    });
    sendRequest(
      { phone: contact.phone, locale },
      {
        onSuccess: () => onGuestChange({ ...sent(OTP_RESEND_SECONDS), code: '' }),
        // The earlier code still works.
        onError: (error) => {
          const seconds = retryAfter(error);
          if (seconds !== null) onGuestChange(sent(seconds));
        },
      },
    );
  }

  return (
    <div className="flex flex-col gap-4 border-t border-border pt-6">
      <Typography variant="title-m">{t('without_account')}</Typography>
      {guest.is_code_step ? (
        <CodeStep
          {...props}
          request={request}
          onResend={() => requestCode(guest)}
          onChangeNumber={() => {
            if (request.isError) request.reset();
            onGuestChange({ is_code_step: false });
          }}
        />
      ) : (
        <ContactForm
          guest={guest}
          request={request}
          onDone={(contact) => {
            if (contact.phone === guest.sent_to) onGuestChange({ ...contact, is_code_step: true });
            else requestCode(contact);
          }}
        />
      )}
    </div>
  );
}

type CodeRequest = Pick<ReturnType<typeof useGuestCodeMutation>, 'error' | 'isPending'>;

function ContactForm({
  guest,
  request,
  onDone,
}: {
  guest: GuestData;
  request: CodeRequest;
  onDone: (contact: Contact) => void;
}) {
  const t = useTranslations('booking');
  const tFields = useTranslations('fields');
  const errorMessage = useErrorMessage();
  const { register, handleSubmit, watch, setValue, formState } = useForm<
    GuestContactFormInput,
    unknown,
    GuestContactFormOutput
  >({
    resolver: zodResolver(GuestContactFormSchema),
    defaultValues: {
      first_name: guest.first_name,
      last_name: guest.last_name,
      phone: guest.phone,
    },
  });
  const fieldError = useFieldError(formState.errors);
  return (
    <form
      noValidate
      onSubmit={handleSubmit(({ first_name, last_name, phone }) =>
        onDone({ first_name, last_name: last_name ?? '', phone }),
      )}
      className="flex flex-col gap-4"
    >
      <Input
        {...register('first_name')}
        autoComplete="given-name"
        label={tFields('first_name')}
        error={fieldError('first_name')}
      />
      <Input
        {...register('last_name')}
        autoComplete="family-name"
        label={tFields('last_name')}
        hint={tFields('optional')}
        error={fieldError('last_name')}
      />
      <PhoneInput
        label={tFields('phone')}
        value={watch('phone')}
        onChange={(phone) => setValue('phone', phone, { shouldValidate: formState.isSubmitted })}
        error={fieldError('phone')}
      />
      <Notice tone="error">{errorMessage(request.error)}</Notice>
      <Button type="submit" size="l" full disabled={request.isPending}>
        {t('get_code')}
      </Button>
    </form>
  );
}

function CodeStep({
  by_guest,
  onForgetErrors,
  guest,
  onGuestChange,
  request,
  onResend,
  onChangeNumber,
}: ContactStepProps & {
  request: CodeRequest;
  onResend: () => void;
  onChangeNumber: () => void;
}) {
  const t = useTranslations('booking');
  const tFields = useTranslations('fields');
  const errorMessage = useErrorMessage();
  const seconds = useSecondsUntil(guest.resend_at);
  const { handleSubmit, setValue, formState } = useForm<OtpFormInput>({
    resolver: zodResolver(OtpFormSchema),
    values: { code: guest.code },
  });
  const fieldError = useFieldError(formState.errors);
  const is_code_refused =
    by_guest.error instanceof ApiError &&
    (by_guest.error.code === 'CODE_WRONG' || by_guest.error.code === 'CODE_EXPIRED');
  const was_sent_before = retryAfter(request.error) !== null;

  return (
    <form
      noValidate
      onSubmit={handleSubmit(({ code }) =>
        by_guest.send({
          first_name: guest.first_name,
          ...(guest.last_name ? { last_name: guest.last_name } : {}),
          phone: guest.phone,
          code,
        }),
      )}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="m-0">
          {t(was_sent_before ? 'code_sent_before' : 'code_sent', { phone: guest.phone })}
        </p>
        <Button variant="ghost" size="s" disabled={request.isPending} onClick={onChangeNumber}>
          {t('change_number')}
        </Button>
      </div>
      <OtpInput
        autoFocus
        label={tFields('code')}
        value={guest.code}
        onChange={(code) => {
          onForgetErrors();
          setValue('code', code, { shouldValidate: formState.isSubmitted });
          onGuestChange({ code });
        }}
        error={is_code_refused ? errorMessage(by_guest.error) : fieldError('code')}
      />
      <Notice tone="error">
        {is_code_refused
          ? undefined
          : (errorMessage(by_guest.error) ??
            (was_sent_before ? undefined : errorMessage(request.error)))}
      </Notice>
      <Button type="submit" size="l" full disabled={by_guest.is_pending}>
        {t('confirm')}
      </Button>
      <Button
        variant="ghost"
        full
        disabled={seconds > 0 || request.isPending || by_guest.is_pending}
        onClick={() => {
          onForgetErrors();
          onResend();
        }}
      >
        {seconds > 0 ? t('resend_in', { time: clock(seconds) }) : t('resend')}
      </Button>
    </form>
  );
}

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** Whole seconds until a moment, renewed every second; 0 when it has passed. */
function useSecondsUntil(moment: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(() => {
      tick();
      if (Date.now() >= moment) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [moment]);
  return Math.max(0, Math.ceil((moment - now) / 1000));
}
