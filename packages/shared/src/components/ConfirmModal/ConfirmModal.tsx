'use client';

import type { ReactNode } from 'react';
import { Button } from '../Button';
import { Modal } from '../Modal';

export interface ConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  closeLabel: string;
  /** Red confirm button for destructive actions (cancel booking, delete account…). */
  destructive?: boolean;
  /** Disables both buttons, e.g. while the request is running. */
  loading?: boolean;
}

/** Small yes/no dialog built on `Modal`. */
export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel,
  closeLabel,
  destructive = false,
  loading = false,
}: ConfirmModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      closeLabel={closeLabel}
      size="s"
      footer={
        <>
          <Button
            size="l"
            full
            variant={destructive ? 'destructive-outline' : 'primary-outline'}
            disabled={loading}
            data-autofocus
            onClick={onClose}
          >
            {cancelLabel}
          </Button>
          <Button size="l" full variant={destructive ? 'destructive-bold' : 'primary-bold'} disabled={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {description ? <div className="text-center text-base text-text-primary">{description}</div> : null}
    </Modal>
  );
}
