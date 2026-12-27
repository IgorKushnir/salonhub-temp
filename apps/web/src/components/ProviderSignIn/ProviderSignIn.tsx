'use client';

import { htmlLang } from '@salonhub/internationalization';
import type { ProviderLoginInput } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import {
  AppleSignInButton,
  Button,
  Divider,
  GoogleSignInButton,
  Modal,
  Notice,
  PasswordInput,
  useToast,
} from '@salonhub/shared/components';
import { useProviderLoginMutation } from '@salonhub/shared/queries';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { storeTokens } from '@/lib/api';
import { useErrorMessage } from '@/lib/form-errors';
import { providers } from '@/lib/providers';

/** Google and Apple buttons, and the password dialog for an email that already has an account. */
export function ProviderSignIn() {
  const t = useTranslations('providers');
  const tFields = useTranslations('fields');
  const tValidation = useTranslations('validation');
  const locale = useLocale();
  const errorMessage = useErrorMessage();
  const toast = useToast();
  const [googleFailed, setGoogleFailed] = useState(false);
  const signIn = useProviderLoginMutation();
  /** The request that waits for the password; the provider's window is not opened again. */
  const [pending, setPending] = useState<ProviderLoginInput | null>(null);
  const [password, setPassword] = useState('');
  const [passwordMissing, setPasswordMissing] = useState(false);

  if (!providers.google && !providers.apple) return null;

  const send = (input: ProviderLoginInput) => {
    signIn.mutate(input, {
      onSuccess: ({ tokens }) => storeTokens(tokens),
      onError: (error) => {
        if (error instanceof ApiError && error.code === 'ACCOUNT_LINK_REQUIRED') setPending(input);
      },
    });
  };
  const close = () => {
    setPending(null);
    setPassword('');
    setPasswordMissing(false);
    signIn.reset();
  };
  const connect = (event: FormEvent) => {
    event.preventDefault();
    setPasswordMissing(!password);
    if (pending && password) send({ ...pending, password });
  };
  // No request was sent in either case. Google reports only that its script did not load, on
  // opening the page, so that stays in the page. Apple reports a failed click.
  const onGoogleError = () => setGoogleFailed(true);
  const onAppleError = () => toast.error(errorMessage(new Error())!);

  return (
    <section aria-label={t('title')} className="flex flex-col items-center gap-4">
      <Divider>{t('title')}</Divider>
      <div className="flex gap-4">
        {providers.google ? (
          <GoogleSignInButton
            clientId={providers.google}
            locale={htmlLang[locale]}
            onToken={(id_token) => send({ provider: 'GOOGLE', id_token, locale })}
            onError={onGoogleError}
          />
        ) : null}
        {providers.apple ? (
          <AppleSignInButton
            {...providers.apple}
            label={t('apple')}
            disabled={signIn.isPending}
            onToken={(id_token, name) => send({ provider: 'APPLE', id_token, locale, ...name })}
            onError={onAppleError}
          />
        ) : null}
      </div>
      <Notice tone="error">{googleFailed ? errorMessage(new Error()) : undefined}</Notice>
      <Modal
        open={pending !== null}
        onClose={close}
        title={t('link_title')}
        closeLabel={t('cancel')}
        size="s"
      >
        <form onSubmit={connect} noValidate className="flex flex-col gap-4">
          <p className="m-0 text-text-primary">{t('link_text')}</p>
          <PasswordInput
            data-autofocus
            label={tFields('password')}
            showLabel={tFields('show_password')}
            hideLabel={tFields('hide_password')}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={passwordMissing ? tValidation('password_required') : undefined}
          />
          <Button type="submit" size="l" full disabled={signIn.isPending}>
            {t('link_submit')}
          </Button>
        </form>
      </Modal>
    </section>
  );
}
