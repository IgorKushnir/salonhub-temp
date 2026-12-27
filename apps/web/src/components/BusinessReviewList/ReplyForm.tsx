'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type BusinessReview,
  ReplyToReviewSchema,
  type ReplyToReviewInput,
} from '@salonhub/shared';
import { Button, Textarea } from '@salonhub/shared/components';
import { useSaveReplyMutation } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

export function ReplyForm({
  business_id,
  review,
  onDone,
}: {
  business_id: string;
  review: BusinessReview;
  onDone: () => void;
}) {
  const t = useTranslations('business_reviews');
  const save = useSaveReplyMutation(business_id, review.id);
  const { register, handleSubmit, watch, formState } = useForm<ReplyToReviewInput>({
    resolver: zodResolver(ReplyToReviewSchema),
    defaultValues: { reply_text: review.reply_text ?? '' },
  });
  const submit = handleSubmit(({ reply_text }) => save.mutate(reply_text, { onSuccess: onDone }));

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-2">
      <Textarea
        {...register('reply_text')}
        value={watch('reply_text')}
        label={t('reply')}
        maxLength={2000}
        error={formState.errors.reply_text ? t('required') : undefined}
      />
      <div className="flex gap-2">
        <Button type="submit" disabled={save.isPending}>
          {t('save')}
        </Button>
        <Button variant="ghost" onClick={onDone}>
          {t('cancel')}
        </Button>
      </div>
    </form>
  );
}
