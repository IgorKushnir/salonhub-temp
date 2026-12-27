'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  BUSINESS_TYPES,
  BusinessInfoFormSchema,
  MAX_BUSINESS_PHONES,
  needsNewReview,
  SOCIAL_NETWORKS,
  type Business,
  type BusinessInfoFormInput,
  type BusinessInfoFormOutput,
  type OwnedBusinessDetails,
} from '@salonhub/shared';
import {
  Button,
  ConfirmModal,
  Input,
  Notice,
  PhoneInput,
  RadioGroup,
  Textarea,
  Typography,
} from '@salonhub/shared/components';
import { useUpdateBusinessMutation } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { BusinessSection } from '@/components/BusinessSection';
import { CategoryField } from '@/components/CategoryField';
import {
  isSlugTaken,
  TAKEN,
  useErrorMessage,
  useFieldError,
  useFocusFirstError,
} from '@/lib/form-errors';
import { keepNewer } from '@/lib/keep-newer';

export function BusinessInfo({ business_id }: { business_id: string }) {
  return (
    <BusinessSection business_id={business_id} back="business" managersOnly>
      {(business) => <InfoForm key={business.id} business={business} />}
    </BusinessSection>
  );
}

const toForm = ({
  type,
  name,
  slug,
  category_id,
  description,
  phones,
  social_links,
}: Business): BusinessInfoFormInput => ({
  type,
  name,
  slug,
  category_id,
  description: description ?? '',
  phones,
  social_links: {
    instagram: social_links.instagram ?? '',
    facebook: social_links.facebook ?? '',
    tiktok: social_links.tiktok ?? '',
    website: social_links.website ?? '',
  },
});

function InfoForm({ business }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('business_info');
  const tBusiness = useTranslations('business');
  const tFields = useTranslations('fields');
  const tValidation = useTranslations('validation');
  const save = useUpdateBusinessMutation(business.id);
  const errorMessage = useErrorMessage();
  const form = useForm<BusinessInfoFormInput, unknown, BusinessInfoFormOutput>({
    resolver: zodResolver(BusinessInfoFormSchema),
    defaultValues: toForm(business),
    shouldFocusError: false,
  });
  const { register, handleSubmit, watch, setValue, setError, formState } = form;
  const formRef = useFocusFirstError(formState);
  const { errors, isSubmitted, isDirty } = formState;
  const fieldError = useFieldError(errors);
  const update = { shouldValidate: isSubmitted, shouldDirty: true };
  const type = watch('type');
  const phones = watch('phones');
  const setPhones = (next: typeof phones) => setValue('phones', next, update);

  /** Valid values that wait for the user to agree to a new approval. */
  const [unconfirmed, setUnconfirmed] = useState<BusinessInfoFormOutput | null>(null);

  const send = (input: BusinessInfoFormOutput) => {
    const show = keepNewer(form);
    save.mutate(input, {
      onSuccess: (saved) => show(toForm(saved)),
      onError: (error) => {
        if (isSlugTaken(error)) setError('slug', { type: TAKEN }, { shouldFocus: true });
      },
      onSettled: () => setUnconfirmed(null),
    });
  };
  const submit = handleSubmit((input) =>
    needsNewReview(business, input) ? setUnconfirmed(input) : send(input),
  );

  return (
    <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-6">
      <RadioGroup
        label={tFields('business_type')}
        options={BUSINESS_TYPES.map((value) => ({
          value,
          label: tBusiness(`type.${value}`),
          description: tBusiness(`type_hint.${value}`),
        }))}
        value={type}
        onChange={(value) => setValue('type', value, update)}
        hint={type === 'MASTER' && business.type === 'SALON' ? t('master_hint') : undefined}
        error={fieldError('type')}
        className="sm:grid-cols-2"
      />
      <Input
        {...register('name')}
        autoComplete="organization"
        label={tFields('business_name')}
        error={fieldError('name')}
      />
      <Textarea
        {...register('description')}
        value={watch('description')}
        label={tFields('description')}
        maxLength={5000}
        rows={6}
        error={fieldError('description')}
      />
      <Input
        {...register('slug')}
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
        saved={business.category_id}
      />
      <section className="flex flex-col gap-4">
        <Typography variant="title-m" as="h2">
          {tFields('phones')}
        </Typography>
        {phones.map((phone, index) => (
          <div key={index} className="flex items-start gap-2">
            <PhoneInput
              label={t('phone_number', { number: index + 1 })}
              value={phone.number}
              onChange={(number) =>
                setPhones(phones.map((other, i) => (i === index ? { ...other, number } : other)))
              }
              error={errors.phones?.[index] ? tValidation('phone') : undefined}
              className="min-w-0 flex-1"
            />
            <Button
              variant="ghost"
              size="l"
              // In line with the control, below its label.
              className="mt-6"
              aria-label={t('remove_phone', { number: index + 1 })}
              onClick={() => setPhones(phones.filter((_, i) => i !== index))}
            >
              <span aria-hidden="true">✕</span>
            </Button>
          </div>
        ))}
        {phones.length < MAX_BUSINESS_PHONES ? (
          <Button
            variant="primary-outline"
            // Without validation: the new row is empty on purpose.
            onClick={() => setValue('phones', [...phones, { number: '' }], { shouldDirty: true })}
          >
            {t('add_phone')}
          </Button>
        ) : null}
      </section>
      <section className="flex flex-col gap-4">
        <Typography variant="title-m" as="h2">
          {t('links')}
        </Typography>
        {SOCIAL_NETWORKS.map((network) => (
          <Input
            key={network}
            {...register(`social_links.${network}`)}
            type="url"
            autoCapitalize="none"
            label={t(network)}
            placeholder="https://"
            error={errors.social_links?.[network] ? tValidation('social_link') : undefined}
          />
        ))}
      </section>
      <Notice tone="error">{isSlugTaken(save.error) ? undefined : errorMessage(save.error)}</Notice>
      {save.isSuccess && !isDirty ? (
        <Notice tone="success">
          {business.status === 'PENDING_REVIEW' ? t('saved_waiting') : tBusiness('saved')}
        </Notice>
      ) : null}
      <Button type="submit" size="l" full disabled={save.isPending}>
        {tBusiness('save')}
      </Button>
      <ConfirmModal
        open={unconfirmed !== null}
        onClose={() => setUnconfirmed(null)}
        onConfirm={() => unconfirmed && send(unconfirmed)}
        title={t('approval_title')}
        description={t('approval_text')}
        confirmLabel={t('approval_confirm')}
        cancelLabel={tBusiness('cancel')}
        closeLabel={tBusiness('close')}
        loading={save.isPending}
      />
    </form>
  );
}
