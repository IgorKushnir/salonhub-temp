'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  OtpFormSchema,
  PhoneLoginFormSchema,
  type OtpFormInput,
  type PhoneLoginFormInput,
} from '@salonhub/shared';
import { Button, Notice, OtpInput, PhoneInput } from '@salonhub/shared/components';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { AfterSignIn, useRedirectQuery } from '@/components/AfterSignIn';
import { Link } from '@/i18n/navigation';
import { useFieldError } from '@/lib/form-errors';

/**
 * Screens for people who booked without an account. Nothing is sent and nobody is signed in yet:
 * see the `otp-code/otp-login-screens` spec.
 */
export function PhoneLogin() {
  const t = useTranslations('phone_login');
  const query = useRedirectQuery();
  const [phone, setPhone] = useState('');
  const [step, setStep] = useState<'phone' | 'code'>('phone');

  return (
    <>
      <AfterSignIn />
      <Notice>{t('notice')}</Notice>
      {step === 'phone' ? (
        <PhoneStep
          phone={phone}
          onDone={(value) => {
            setPhone(value);
            setStep('code');
          }}
        />
      ) : (
        <CodeStep phone={phone} onBack={() => setStep('phone')} />
      )}
      <p className="m-0 text-center">
        <Link href={{ pathname: '/login', query }}>{t('back')}</Link>
      </p>
    </>
  );
}

function PhoneStep({ phone, onDone }: { phone: string; onDone: (phone: string) => void }) {
  const t = useTranslations('phone_login');
  const tFields = useTranslations('fields');
  const { handleSubmit, watch, setValue, formState } = useForm<PhoneLoginFormInput>({
    resolver: zodResolver(PhoneLoginFormSchema),
    defaultValues: { phone },
  });
  const fieldError = useFieldError(formState.errors);
  return (
    <form
      noValidate
      onSubmit={handleSubmit((form) => onDone(form.phone))}
      className="flex flex-col gap-6"
    >
      <PhoneInput
        label={tFields('phone')}
        value={watch('phone')}
        onChange={(value) => setValue('phone', value, { shouldValidate: formState.isSubmitted })}
        error={fieldError('phone')}
      />
      <Button type="submit" size="l" full>
        {t('get_code')}
      </Button>
    </form>
  );
}

function CodeStep({ phone, onBack }: { phone: string; onBack: () => void }) {
  const t = useTranslations('phone_login');
  const tFields = useTranslations('fields');
  const { handleSubmit, watch, setValue, formState } = useForm<OtpFormInput>({
    resolver: zodResolver(OtpFormSchema),
    defaultValues: { code: '' },
  });
  const fieldError = useFieldError(formState.errors);
  return (
    <form noValidate onSubmit={handleSubmit(() => {})} className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="m-0">{t('number', { phone })}</p>
        <Button variant="ghost" size="s" onClick={onBack}>
          {t('change_number')}
        </Button>
      </div>
      <OtpInput
        label={tFields('code')}
        value={watch('code')}
        onChange={(code) => setValue('code', code, { shouldValidate: formState.isSubmitted })}
        error={fieldError('code')}
      />
      <Notice tone="error">{formState.isSubmitSuccessful ? t('unavailable') : undefined}</Notice>
      <Button type="submit" size="l" full>
        {t('submit')}
      </Button>
      <Button variant="ghost" full disabled>
        {t('resend')}
      </Button>
    </form>
  );
}
