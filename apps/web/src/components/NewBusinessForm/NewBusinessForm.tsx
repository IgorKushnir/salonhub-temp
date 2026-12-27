'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  BUSINESS_TYPES,
  CreateBusinessSchema,
  slugify,
  type CreateBusinessInput,
  type CreateBusinessOutput,
} from '@salonhub/shared';
import { Button, Input, Notice, RadioGroup } from '@salonhub/shared/components';
import { useCreateBusinessMutation } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { CategoryField } from '@/components/CategoryField';
import { RequireSignIn } from '@/components/RequireSignIn';
import { useRouter } from '@/i18n/navigation';
import {
  isSlugTaken,
  TAKEN,
  useErrorMessage,
  useFieldError,
  useFocusFirstError,
} from '@/lib/form-errors';

export function NewBusinessForm() {
  return (
    <RequireSignIn>
      <Form />
    </RequireSignIn>
  );
}

function Form() {
  const t = useTranslations('business_new');
  const tBusiness = useTranslations('business');
  const tFields = useTranslations('fields');
  const router = useRouter();
  const create = useCreateBusinessMutation();
  const errorMessage = useErrorMessage();
  const { handleSubmit, watch, setValue, setError, register, formState } = useForm<
    CreateBusinessInput,
    unknown,
    CreateBusinessOutput
  >({
    resolver: zodResolver(CreateBusinessSchema),
    defaultValues: { type: 'SALON', name: '', slug: '', category_id: '' },
    shouldFocusError: false,
  });
  const formRef = useFocusFirstError(formState);
  /** The address follows the name until the user writes their own. */
  const [ownSlug, setOwnSlug] = useState(false);
  const fieldError = useFieldError(formState.errors);
  const update = { shouldValidate: formState.isSubmitted };

  const submit = handleSubmit((input) =>
    create.mutate(input, {
      onSuccess: ({ id }) =>
        router.replace({ pathname: '/businesses/[business_id]', params: { business_id: id } }),
      onError: (error) => {
        if (isSlugTaken(error)) setError('slug', { type: TAKEN }, { shouldFocus: true });
      },
    }),
  );

  return (
    <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-6">
      <Notice>{t('approval')}</Notice>
      <RadioGroup
        label={tFields('business_type')}
        options={BUSINESS_TYPES.map((value) => ({
          value,
          label: tBusiness(`type.${value}`),
          description: tBusiness(`type_hint.${value}`),
        }))}
        value={watch('type')}
        onChange={(type) => setValue('type', type, update)}
        error={fieldError('type')}
        className="sm:grid-cols-2"
      />
      <Input
        {...register('name', {
          onChange: (event: { target: { value: string } }) => {
            if (!ownSlug) setValue('slug', slugify(event.target.value), update);
          },
        })}
        autoComplete="organization"
        label={tFields('business_name')}
        error={fieldError('name')}
      />
      <Input
        {...register('slug', { onChange: () => setOwnSlug(true) })}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        label={tFields('slug')}
        hint={tBusiness('slug_hint')}
        error={fieldError('slug')}
      />
      <CategoryField
        value={watch('category_id')}
        onChange={(id) => setValue('category_id', id, update)}
        error={fieldError('category_id')}
      />
      <Notice tone="error">
        {isSlugTaken(create.error) ? undefined : errorMessage(create.error)}
      </Notice>
      <Button type="submit" size="l" full disabled={create.isPending}>
        {t('submit')}
      </Button>
    </form>
  );
}
