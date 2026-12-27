import type { ReactNode } from 'react';

export type BadgeTone =
  'neutral' | 'primary' | 'success' | 'danger' | 'primary-bold' | 'success-bold';

const tones: Record<BadgeTone, string> = {
  neutral: 'bg-surface-muted text-text-secondary',
  primary: 'bg-primary-50 text-primary-700',
  success: 'bg-success-50 text-success-700',
  danger: 'bg-danger-50 text-danger-700',
  'primary-bold': 'bg-primary text-white uppercase',
  'success-bold': 'bg-success-700 text-white uppercase',
};

export interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

/** Small colored status. The text says everything; the color only helps to find it. */
export function Badge({ tone = 'neutral', children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
