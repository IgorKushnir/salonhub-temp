import type { ReactNode } from 'react';

export type NoticeTone = 'info' | 'success' | 'error';

const tones: Record<NoticeTone, { role: string; className: string }> = {
  info: { role: 'note', className: 'rounded-lg bg-primary-50 p-4 text-center text-text-primary' },
  success: { role: 'status', className: 'text-sm text-text-secondary' },
  error: { role: 'alert', className: 'text-sm text-danger' },
};

export interface NoticeProps {
  tone?: NoticeTone;
  /** Nothing is rendered when empty, so a possible error can be passed as it is. */
  children?: ReactNode;
  className?: string;
}

/** Message about a whole form or page; errors of one field belong to the field. */
export function Notice({ tone = 'info', children, className = '' }: NoticeProps) {
  if (!children) return null;
  const { role, className: toneClass } = tones[tone];
  return (
    <p role={role} className={`m-0 ${toneClass} ${className}`}>
      {children}
    </p>
  );
}
