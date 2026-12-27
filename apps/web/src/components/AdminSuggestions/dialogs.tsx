import { zodResolver } from '@hookform/resolvers/zod';
import {
  type AddSuggestionFormInput,
  AddSuggestionFormSchema,
  type AdminSuggestion,
  type RejectSuggestionFormInput,
  RejectSuggestionFormSchema,
  slugify,
  type SuggestionDecisionInput,
  type UseExistingFormInput,
  UseExistingFormSchema,
} from '@salonhub/shared';
import { Button, Field, Input, Modal, Notice, Select, Textarea } from '@salonhub/shared/components';
import { useCatalogQuery } from '@salonhub/shared/queries';
import { useLocale, useTranslations } from 'next-intl';
import { type ReactNode, type RefObject, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { LoadFailed } from '@/components/LoadFailed';
import {
  isSlugTaken,
  TAKEN,
  useErrorMessage,
  useFieldError,
  useFocusFirstError,
} from '@/lib/form-errors';

export interface AnswerDialogProps {
  suggestion: AdminSuggestion;
  error: unknown;
  pending: boolean;
  onClose: () => void;
  onSend: (decision: SuggestionDecisionInput) => void;
}

interface FrameProps extends Omit<AnswerDialogProps, 'onSend'> {
  title: string;
  submitLabel: string;
  destructive?: boolean;
  formRef: RefObject<HTMLFormElement | null>;
  onSubmit: () => void;
  children: ReactNode;
}

function Frame({
  suggestion,
  error,
  pending,
  onClose,
  title,
  submitLabel,
  destructive = false,
  formRef,
  onSubmit,
  children,
}: FrameProps) {
  const t = useTranslations('admin_suggestions');
  const tBusiness = useTranslations('business');
  const errorMessage = useErrorMessage();
  return (
    <Modal open onClose={onClose} title={title} closeLabel={tBusiness('close')}>
      <form
        ref={formRef}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
        className="flex flex-col gap-6"
      >
        <p className="m-0 text-center break-words">{t('suggested', { name: suggestion.name })}</p>
        {children}
        <Notice tone="error">{isSlugTaken(error) ? undefined : errorMessage(error)}</Notice>
        <Button
          type="submit"
          size="l"
          full
          variant={destructive ? 'destructive-bold' : 'primary-bold'}
          disabled={pending}
        >
          {submitLabel}
        </Button>
      </form>
    </Modal>
  );
}

/** A suggestion is one text in one language; the admin gives the name in both. */
function namesOf(text: string) {
  return /\p{Script=Cyrillic}/u.test(text) ? { en: '', ua: text } : { en: text, ua: '' };
}

export function AddDialog({ onSend, ...props }: AnswerDialogProps) {
  const t = useTranslations('admin_suggestions');
  const tValidation = useTranslations('validation');
  const names = namesOf(props.suggestion.name);
  const { register, handleSubmit, setValue, setError, formState } = useForm<AddSuggestionFormInput>(
    {
      resolver: zodResolver(AddSuggestionFormSchema),
      defaultValues: { name: names, slug: slugify(names.en) },
      shouldFocusError: false,
    },
  );
  const formRef = useFocusFirstError(formState);
  const fieldError = useFieldError(formState.errors);
  /** The slug follows the English name until the admin writes their own. */
  const [ownSlug, setOwnSlug] = useState(false);
  const { error } = props;
  // Follows the error itself, so that the same refusal is shown again after another try.
  useEffect(() => {
    if (isSlugTaken(error)) setError('slug', { type: TAKEN }, { shouldFocus: true });
  }, [error, setError]);
  const nameError = (locale: 'en' | 'ua') =>
    formState.errors.name?.[locale] ? tValidation('name') : undefined;

  return (
    <Frame
      {...props}
      title={t(`add_title.${props.suggestion.kind}`)}
      submitLabel={t('add')}
      formRef={formRef}
      onSubmit={handleSubmit((input) => onSend({ action: 'ADD', ...input }))}
    >
      <Input
        {...register('name.en', {
          onChange: (event: { target: { value: string } }) => {
            if (ownSlug) return;
            setValue('slug', slugify(event.target.value), {
              shouldValidate: formState.isSubmitted,
            });
          },
        })}
        data-autofocus
        autoComplete="off"
        label={t('name_en')}
        error={nameError('en')}
      />
      <Input
        {...register('name.ua')}
        autoComplete="off"
        label={t('name_ua')}
        error={nameError('ua')}
      />
      <Input
        {...register('slug', { onChange: () => setOwnSlug(true) })}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        label={t('slug')}
        hint={t('slug_hint')}
        error={fieldError('slug')}
      />
    </Frame>
  );
}

export function UseExistingDialog({ onSend, ...props }: AnswerDialogProps) {
  const t = useTranslations('admin_suggestions');
  const { kind } = props.suggestion;
  const catalog = useCatalogQuery(useLocale());
  const { handleSubmit, watch, setValue, formState } = useForm<UseExistingFormInput>({
    resolver: zodResolver(UseExistingFormSchema),
    defaultValues: { target_id: '' },
    shouldFocusError: false,
  });
  const formRef = useFocusFirstError(formState);
  const fieldError = useFieldError(formState.errors);
  const options = (catalog.data ?? []).flatMap((category) =>
    kind === 'CATEGORY'
      ? [{ value: category.id, label: category.name }]
      : category.groups.map(({ id, name }) => ({
          value: id,
          label: name,
          description: category.name,
        })),
  );

  return (
    <Frame
      {...props}
      title={t('use_title')}
      submitLabel={t('save')}
      formRef={formRef}
      onSubmit={handleSubmit((input) => onSend({ action: 'USE_EXISTING', ...input }))}
    >
      {catalog.isError && !catalog.data ? (
        <LoadFailed onRetry={() => void catalog.refetch()} />
      ) : (
        <Field
          htmlFor="suggestion-target"
          label={t(`target.${kind}`)}
          error={fieldError('target_id')}
        >
          <Select
            aria-label={t(`target.${kind}`)}
            placeholder={t('choose')}
            searchable
            searchPlaceholder={t('search')}
            emptyLabel={t('nothing_found')}
            options={options}
            value={watch('target_id') || null}
            onChange={(id) => setValue('target_id', id, { shouldValidate: formState.isSubmitted })}
          />
        </Field>
      )}
    </Frame>
  );
}

export function RejectDialog({ onSend, ...props }: AnswerDialogProps) {
  const t = useTranslations('admin_suggestions');
  const { register, handleSubmit, watch, formState } = useForm<RejectSuggestionFormInput>({
    resolver: zodResolver(RejectSuggestionFormSchema),
    defaultValues: { reason: '' },
    shouldFocusError: false,
  });
  const formRef = useFocusFirstError(formState);
  const fieldError = useFieldError(formState.errors);
  return (
    <Frame
      {...props}
      title={t('reject_title')}
      submitLabel={t('reject')}
      destructive
      formRef={formRef}
      onSubmit={handleSubmit((input) => onSend({ action: 'REJECT', ...input }))}
    >
      <Textarea
        {...register('reason')}
        value={watch('reason')}
        data-autofocus
        label={t('reason')}
        hint={t('reason_hint')}
        maxLength={500}
        rows={4}
        error={fieldError('reason')}
      />
    </Frame>
  );
}
