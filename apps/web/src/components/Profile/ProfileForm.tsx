'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { locales, UpdateUserSchema, type UpdateUserInput, type User } from '@salonhub/shared';
import {
  Button,
  Checkbox,
  Field,
  Input,
  Notice,
  PhoneInput,
  Select,
} from '@salonhub/shared/components';
import { useUpdateMeMutation } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { BirthdayInput } from '@/components/BirthdayInput';
import { useErrorMessage, useFieldError } from '@/lib/form-errors';
import { keepNewer } from '@/lib/keep-newer';

const toForm = (user: User): UpdateUserInput => ({
  first_name: user.first_name,
  last_name: user.last_name ?? '',
  birthday: user.birthday,
  news_subscribed: user.news_subscribed,
  locale: user.locale,
});

export function ProfileForm({ user }: { user: User }) {
  const t = useTranslations('profile');
  const tFields = useTranslations('fields');
  const tLanguage = useTranslations('language');
  const save = useUpdateMeMutation();
  const errorMessage = useErrorMessage();
  const form = useForm<UpdateUserInput>({
    resolver: zodResolver(UpdateUserSchema),
    defaultValues: toForm(user),
  });
  const { register, handleSubmit, watch, setValue, formState } = form;
  // Read on every render: react-hook-form tracks only what the last render has read.
  const { isDirty } = formState;
  const fieldError = useFieldError(formState.errors);
  const update = { shouldValidate: formState.isSubmitted, shouldDirty: true };

  return (
    <form
      noValidate
      onSubmit={handleSubmit((input) => {
        const show = keepNewer(form);
        save.mutate(input, { onSuccess: (saved) => show(toForm(saved)) });
      })}
      className="flex flex-col gap-6"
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
        error={fieldError('last_name')}
      />
      <BirthdayInput
        value={watch('birthday')}
        onChange={(date) => setValue('birthday', date, update)}
        error={fieldError('birthday')}
      />
      <Input label={tFields('email')} value={user.email ?? ''} disabled readOnly />
      <PhoneInput
        label={tFields('phone')}
        value={user.phone ?? ''}
        onChange={() => {}}
        disabled
        hint={t('contacts_hint')}
      />
      <Field htmlFor="profile-locale" label={tFields('locale')} hint={t('locale_hint')}>
        <Select
          aria-label={tFields('locale')}
          options={locales.map((value) => ({ value, label: tLanguage(value) }))}
          value={watch('locale') ?? null}
          onChange={(locale) => setValue('locale', locale, update)}
        />
      </Field>
      <Checkbox
        checked={watch('news_subscribed') ?? false}
        onChange={(checked) => setValue('news_subscribed', checked, update)}
      >
        {tFields('news_subscribed')}
      </Checkbox>
      <Notice tone="error">{errorMessage(save.error)}</Notice>
      {save.isSuccess && !isDirty ? <Notice tone="success">{t('saved')}</Notice> : null}
      <Button type="submit" size="l" full disabled={save.isPending}>
        {t('save')}
      </Button>
    </form>
  );
}
