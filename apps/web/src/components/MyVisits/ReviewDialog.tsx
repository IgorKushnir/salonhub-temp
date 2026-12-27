'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type ClientVisit,
  ReviewFormSchema,
  type ReviewFormInput,
  type ReviewFormOutput,
} from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { Button, Modal, RatingInput, Textarea } from '@salonhub/shared/components';
import { useCreateReviewMutation } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useForm } from 'react-hook-form';

const isReviewed = (error: unknown) =>
  error instanceof ApiError && error.code === 'UNIQUE_CONFLICT';

/** Stars and an optional text for one visit. A failed request keeps both. */
export function ReviewDialog({ visit, onClose }: { visit: ClientVisit; onClose: () => void }) {
  const t = useTranslations('visits');
  const tRating = useTranslations('rating');
  const id = useId();
  const create = useCreateReviewMutation({
    errorMessage: (error) => (isReviewed(error) ? t('already_reviewed') : undefined),
  });
  const { register, handleSubmit, watch, setValue, formState } = useForm<
    ReviewFormInput,
    unknown,
    ReviewFormOutput
  >({ resolver: zodResolver(ReviewFormSchema), defaultValues: { rating: 0, text: '' } });

  const submit = handleSubmit((values) =>
    create.mutate(
      { appointment_id: visit.id, ...values },
      {
        onSuccess: onClose,
        // The list shows that review when it has loaded again.
        onError: (error) => {
          if (isReviewed(error)) onClose();
        },
      },
    ),
  );

  return (
    <Modal
      open
      onClose={onClose}
      title={t('review_title')}
      closeLabel={t('close')}
      footer={
        <Button type="submit" form={id} size="l" full disabled={create.isPending}>
          {t('send')}
        </Button>
      }
    >
      <form
        id={id}
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-4"
      >
        <p className="m-0 text-center break-words">
          {visit.business.name} · {visit.procedure.name}
        </p>
        <RatingInput
          label={t('rating')}
          starLabel={(rating) => tRating('stars', { rating })}
          value={watch('rating')}
          onChange={(rating) =>
            setValue('rating', rating, { shouldValidate: formState.isSubmitted })
          }
          error={formState.errors.rating ? t('rating_required') : undefined}
        />
        <Textarea {...register('text')} value={watch('text')} label={t('text')} maxLength={2000} />
      </form>
    </Modal>
  );
}
