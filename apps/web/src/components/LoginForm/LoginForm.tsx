'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { LoginSchema, type LoginInput } from '@salonhub/shared';
import { Button, Input, Notice, PasswordInput, Typography } from '@salonhub/shared/components';
import { useLoginMutation } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { AfterSignIn, useRedirectQuery } from '@/components/AfterSignIn';
import { ProviderSignIn } from '@/components/ProviderSignIn';
import { Link } from '@/i18n/navigation';
import { storeTokens } from '@/lib/api';
import { useErrorMessage, useFieldError } from '@/lib/form-errors';

export function LoginForm() {
  const t = useTranslations('login');
  const tFields = useTranslations('fields');
  const tValidation = useTranslations('validation');
  const query = useRedirectQuery();
  const login = useLoginMutation();
  const errorMessage = useErrorMessage();
  const { register, handleSubmit, formState } = useForm<LoginInput>({
    resolver: zodResolver(LoginSchema),
    defaultValues: { email: '', password: '' },
  });
  const fieldError = useFieldError(formState.errors);

  return (
    <>
      <AfterSignIn />
      <form
        noValidate
        onSubmit={handleSubmit((input) =>
          login.mutate(input, { onSuccess: ({ tokens }) => storeTokens(tokens) }),
        )}
        className="flex flex-col gap-6"
      >
        <Input
          {...register('email')}
          type="email"
          autoComplete="email"
          label={tFields('email')}
          error={fieldError('email')}
        />
        <PasswordInput
          {...register('password')}
          label={tFields('password')}
          showLabel={tFields('show_password')}
          hideLabel={tFields('hide_password')}
          error={formState.errors.password ? tValidation('password_required') : undefined}
        />
        <Notice tone="error">{errorMessage(login.error)}</Notice>
        <Button type="submit" size="l" full disabled={login.isPending}>
          {t('submit')}
        </Button>
        <p className="m-0 text-center">
          {t('no_account')} <Link href={{ pathname: '/registration', query }}>{t('register')}</Link>
        </p>
      </form>
      <ProviderSignIn />
      <section className="flex flex-col items-center gap-2 pt-4 text-center">
        <Typography variant="title-l">{t('guest_title')}</Typography>
        <Typography>{t('guest_text')}</Typography>
        <Link
          href={{ pathname: '/login/phone', query }}
          className="mt-4 flex h-12 items-center rounded-lg border border-primary px-6 transition-colors duration-200 hover:bg-primary-50"
        >
          {t('guest_action')}
        </Link>
      </section>
    </>
  );
}
