'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { RegisterFormSchema, RegisterUserSchema, type RegisterFormInput } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import {
  Button,
  Checkbox,
  Input,
  Notice,
  PasswordInput,
  PhoneInput,
} from '@salonhub/shared/components';
import { useInvitePreviewQuery, useRegisterMutation } from '@salonhub/shared/queries';
import { useLocale, useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { AfterSignIn, useRedirectQuery } from '@/components/AfterSignIn';
import { BirthdayInput } from '@/components/BirthdayInput';
import { InviteFailed } from '@/components/InviteFailed';
import { ProviderSignIn } from '@/components/ProviderSignIn';
import { Link } from '@/i18n/navigation';
import { storeTokens } from '@/lib/api';
import { TAKEN, useErrorMessage, useFieldError } from '@/lib/form-errors';
import { inviteTokenOf } from '@/lib/invite-link';

const TAKEN_FIELDS = { EMAIL_TAKEN: 'email', PHONE_TAKEN: 'phone' } as const;
const takenField = (error: unknown) =>
  error instanceof ApiError ? TAKEN_FIELDS[error.code as keyof typeof TAKEN_FIELDS] : undefined;

/** A person who comes from an invite registers with the invited email. */
export function RegistrationForm() {
  const token = inviteTokenOf(useRedirectQuery()?.redirect ?? null);
  return (
    <>
      <AfterSignIn />
      {token ? <InvitedRegistration token={token} /> : <Registration />}
    </>
  );
}

function InvitedRegistration({ token }: { token: string }) {
  const t = useTranslations('invite');
  const { data, error, isError, refetch } = useInvitePreviewQuery(token);
  if (data) return <Registration invitedEmail={data.email} />;
  if (!isError) return null;
  return <InviteFailed error={error} notValid={t('not_valid')} onRetry={() => void refetch()} />;
}

function Registration({ invitedEmail }: { invitedEmail?: string }) {
  const t = useTranslations('registration');
  const tFields = useTranslations('fields');
  const locale = useLocale();
  const query = useRedirectQuery();
  const registration = useRegisterMutation();
  const errorMessage = useErrorMessage();
  const { register, handleSubmit, watch, setValue, setError, formState } =
    useForm<RegisterFormInput>({
      resolver: zodResolver(RegisterFormSchema),
      defaultValues: {
        first_name: '',
        last_name: '',
        phone: '',
        email: invitedEmail ?? '',
        news_subscribed: false,
        password: '',
        password_confirmation: '',
      },
    });
  const fieldError = useFieldError(formState.errors);
  const update = { shouldValidate: formState.isSubmitted };
  const passwordLabels = {
    showLabel: tFields('show_password'),
    hideLabel: tFields('hide_password'),
  };

  const submit = handleSubmit((form) =>
    registration.mutate(
      // Drops the repeated password.
      RegisterUserSchema.strip().parse({ ...form, locale }),
      {
        onSuccess: ({ tokens }) => storeTokens(tokens),
        onError: (error) => {
          const field = takenField(error);
          if (field) setError(field, { type: TAKEN }, { shouldFocus: true });
        },
      },
    ),
  );

  return (
    <>
      <form noValidate onSubmit={submit} className="flex flex-col gap-6">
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
          error={fieldError('last_name')}
        />
        <BirthdayInput
          value={watch('birthday')}
          onChange={(date) => setValue('birthday', date ?? undefined, update)}
          error={fieldError('birthday')}
        />
        <PhoneInput
          label={tFields('phone')}
          value={watch('phone')}
          onChange={(phone) => setValue('phone', phone, update)}
          error={fieldError('phone')}
        />
        <Input
          // Not registered when fixed: the value stays the default one of the form.
          {...(invitedEmail ? { value: invitedEmail, disabled: true } : register('email'))}
          type="email"
          autoComplete="email"
          label={tFields('email')}
          hint={invitedEmail && t('invited_email')}
          error={fieldError('email')}
        />
        <PasswordInput
          {...register('password')}
          {...passwordLabels}
          autoComplete="new-password"
          label={tFields('password')}
          error={fieldError('password')}
        />
        <PasswordInput
          {...register('password_confirmation')}
          {...passwordLabels}
          autoComplete="new-password"
          label={tFields('password_confirmation')}
          error={fieldError('password_confirmation')}
        />
        <Checkbox
          checked={watch('news_subscribed') ?? false}
          onChange={(checked) => setValue('news_subscribed', checked)}
        >
          {tFields('news_subscribed')}
        </Checkbox>
        <Notice tone="error">
          {takenField(registration.error) ? undefined : errorMessage(registration.error)}
        </Notice>
        <Button type="submit" size="l" full disabled={registration.isPending}>
          {t('submit')}
        </Button>
        <p className="m-0 text-center">
          {t('has_account')} <Link href={{ pathname: '/login', query }}>{t('login')}</Link>
        </p>
      </form>
      <ProviderSignIn />
    </>
  );
}
