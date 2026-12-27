'use client';

import { ApiError } from '@salonhub/shared/api';
import { ToastProvider, useToast } from '@salonhub/shared/components';
import type { ToastMeta } from '@salonhub/shared/queries';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, type ReactNode } from 'react';
import { useErrorMessage } from '@/lib/form-errors';

/** The toasts of the app, and the one place that tells how a request has ended. */
export function Toasts({ children }: { children: ReactNode }) {
  const t = useTranslations('toast');
  return (
    <ToastProvider closeLabel={t('close')}>
      <MutationToasts />
      {children}
    </ToastProvider>
  );
}

const isQuiet = (error: unknown, meta: ToastMeta) =>
  error instanceof ApiError &&
  Boolean(
    meta.isAtField?.(error) ||
    (error.code &&
      (meta.fieldCodes?.includes(error.code) || meta.silentCodes?.includes(error.code))) ||
      (error.status && meta.silentStatuses?.includes(error.status)),
  );

/**
 * Listens to all mutations, so that one is also told when the component that has sent it is gone.
 */
function MutationToasts() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const t = useTranslations('toast');
  const errorMessage = useErrorMessage();
  const texts = useRef({ t, errorMessage });
  useEffect(() => {
    texts.current = { t, errorMessage };
  });

  useEffect(
    () =>
      queryClient.getMutationCache().subscribe((event) => {
        if (event.type !== 'updated') return;
        const { action, mutation } = event;
        const meta: ToastMeta = mutation.meta ?? {};
        const { variables } = mutation.state;
        if (action.type === 'success') {
          const { success = 'saved' } = meta;
          if (meta.successMessage) toast.success(meta.successMessage(variables));
          else if (success !== false) {
            const key = typeof success === 'function' ? success(action.data, variables) : success;
            toast.success(texts.current.t(key));
          }
        } else if (action.type === 'error' && !isQuiet(action.error, meta)) {
          const text = meta.errorMessage?.(action.error) ?? texts.current.errorMessage(action.error);
          if (text) toast.error(text);
        }
      }),
    [queryClient, toast],
  );

  return null;
}
