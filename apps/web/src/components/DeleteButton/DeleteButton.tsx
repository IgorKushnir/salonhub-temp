'use client';

import { Button, ConfirmModal, Notice } from '@salonhub/shared/components';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

export interface DeleteButtonProps {
  label: string;
  title: string;
  /** What is deleted and what follows from it. */
  text: string;
  error?: string;
  mutation: {
    mutate: (input: undefined, options: { onSuccess: () => void; onError: () => void }) => void;
    isPending: boolean;
    isSuccess: boolean;
  };
  /** Leaves the page of what no longer exists. */
  onDeleted: () => void;
}

/** Last section of a page: deletes its subject after a confirmation. */
export function DeleteButton({
  label,
  title,
  text,
  error,
  mutation,
  onDeleted,
}: DeleteButtonProps) {
  const t = useTranslations('business');
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="flex flex-col gap-4 border-t border-border pt-8">
      <Button size="l" full variant="destructive-outline" onClick={() => setConfirming(true)}>
        {label}
      </Button>
      <Notice tone="error">{error}</Notice>
      <ConfirmModal
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() =>
          mutation.mutate(undefined, {
            onSuccess: onDeleted,
            onError: () => setConfirming(false),
          })
        }
        title={title}
        description={<span className="break-words">{text}</span>}
        confirmLabel={t('delete_confirm')}
        cancelLabel={t('cancel')}
        closeLabel={t('close')}
        destructive
        loading={mutation.isPending || mutation.isSuccess}
      />
    </div>
  );
}
