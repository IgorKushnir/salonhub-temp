'use client';

import { ApiError } from '@salonhub/shared/api';
import { useTranslations, type Messages } from 'next-intl';
import { useEffect, useRef } from 'react';
import type { FieldErrors, FieldValues, FormState } from 'react-hook-form';

type ValidationKey = keyof Messages['validation'];
type ErrorKey = keyof Messages['errors'];

/** The `type` of an error set for a contact that another account already has. */
export const TAKEN = 'taken';

/** Translated error of a field. Zod's own messages are English, so the field name decides. */
export function useFieldError<T extends FieldValues>(errors: FieldErrors<T>) {
  const t = useTranslations('validation');
  return (name: keyof T & ValidationKey): string | undefined => {
    const error = errors[name];
    if (!error) return undefined;
    return t(error.type === TAKEN ? (`${name}_taken` as ValidationKey) : name);
  };
}

/** Translated message for a failed request; codes without a text of their own get a general one. */
export function useErrorMessage() {
  const t = useTranslations('errors');
  return (error: unknown): string | undefined => {
    if (!error) return undefined;
    const code = error instanceof ApiError ? error.code : null;
    return t(code && t.has(code as ErrorKey) ? (code as ErrorKey) : 'unknown');
  };
}

/** The chosen web address belongs to another business; the message is shown at its field. */
export const isSlugTaken = (error: unknown) =>
  error instanceof ApiError && error.code === 'SLUG_TAKEN';

/**
 * Moves to the first error after a refused submit. react-hook-form can do it only for inputs it
 * has registered, so a form with other controls gives it `shouldFocusError: false`.
 */
export function useFocusFirstError<T extends FieldValues>({ submitCount }: FormState<T>) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!submitCount) return;
    const message = form.current?.querySelector('[role="alert"]');
    const field = message?.parentElement;
    const control =
      field?.querySelector<HTMLElement>('[aria-invalid="true"]:not(fieldset)') ??
      field?.querySelector<HTMLElement>('input, button, [tabindex="0"]');
    control?.focus({ preventScroll: true });
    message?.scrollIntoView?.({ block: 'center' });
  }, [submitCount]);
  return form;
}
