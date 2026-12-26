'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type CatalogSuggestionFormInput,
  type CatalogSuggestionFormOutput,
  CatalogSuggestionFormSchema,
  type CatalogSuggestionKind,
  type CatalogTree,
} from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { Button, Field, Input, Modal, Notice, Select, Textarea } from '@salonhub/shared/components';
import { useCreateCatalogSuggestionMutation } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { useErrorMessage, useFieldError, useFocusFirstError } from '@/lib/form-errors';

export interface SuggestionDialogProps {
  business_id: string;
  kind: CatalogSuggestionKind;
  catalog: CatalogTree;
  /** The category chosen on the page, or an empty text. */
  category_id: string;
  onClose: () => void;
  onSent: () => void;
  /** The suggested name turned out to be in the catalog already. */
  onChoose: (chosen: { category_id: string; group_id: string }) => void;
}

/**
 * Suggests a category or group for the catalog. Render it outside of other forms: in React a submit
 * also reaches the forms around a dialog.
 */
export function SuggestionDialog({
  business_id,
  kind,
  catalog,
  category_id,
  onClose,
  onSent,
  onChoose,
}: SuggestionDialogProps) {
  const t = useTranslations('suggestions');
  const tFields = useTranslations('fields');
  const tBusiness = useTranslations('business');
  const create = useCreateCatalogSuggestionMutation(business_id);
  const errorMessage = useErrorMessage();
  const { register, handleSubmit, watch, setValue, formState } = useForm<
    CatalogSuggestionFormInput,
    unknown,
    CatalogSuggestionFormOutput
  >({
    resolver: zodResolver(CatalogSuggestionFormSchema),
    defaultValues: {
      kind,
      name: '',
      comment: '',
      category_id:
        kind === 'GROUP' && catalog.some(({ id }) => id === category_id) ? category_id : '',
    },
    shouldFocusError: false,
  });
  const formRef = useFocusFirstError(formState);
  const fieldError = useFieldError(formState.errors);

  const existing = () => {
    if (!(create.error instanceof ApiError && create.error.code === 'ALREADY_IN_CATALOG')) return;
    const name = create.variables?.name.toLowerCase();
    const same = (node: { name: string }) => node.name.trim().toLowerCase() === name;
    if (kind === 'CATEGORY') {
      const category = catalog.find(same);
      return category && { category_id: category.id, group_id: '', name: category.name };
    }
    const category = catalog.find(({ id }) => id === create.variables?.category_id);
    const group = category?.groups.find(same);
    return category && group && { category_id: category.id, group_id: group.id, name: group.name };
  };
  const found = existing();

  return (
    <Modal open onClose={onClose} title={t(`suggest.${kind}`)} closeLabel={tBusiness('close')}>
      <form
        ref={formRef}
        noValidate
        onSubmit={handleSubmit((input) => create.mutate(input, { onSuccess: onSent }))}
        className="flex flex-col gap-6"
      >
        {kind === 'GROUP' ? (
          <Field
            htmlFor="suggestion-category"
            label={t('category')}
            error={fieldError('category_id')}
          >
            <Select
              aria-label={t('category')}
              placeholder={t('choose')}
              options={catalog.map(({ id, name }) => ({ value: id, label: name }))}
              value={watch('category_id') || null}
              onChange={(id) =>
                setValue('category_id', id, { shouldValidate: formState.isSubmitted })
              }
            />
          </Field>
        ) : null}
        <Input
          {...register('name')}
          data-autofocus
          autoComplete="off"
          label={t('name')}
          error={fieldError('name')}
        />
        <Textarea
          {...register('comment')}
          value={watch('comment')}
          label={`${t('comment')} (${tFields('optional').toLowerCase()})`}
          maxLength={500}
          rows={3}
          error={fieldError('comment')}
        />
        <Notice tone="error">{errorMessage(create.error)}</Notice>
        {found ? (
          <Button full variant="primary-outline" onClick={() => onChoose(found)}>
            {t('choose_existing', { name: found.name })}
          </Button>
        ) : null}
        <Button type="submit" size="l" full disabled={create.isPending}>
          {t('send')}
        </Button>
      </form>
    </Modal>
  );
}
