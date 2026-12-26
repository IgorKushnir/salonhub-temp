'use client';

import { Button, Notice } from '@salonhub/shared/components';
import { useTranslations } from 'next-intl';

/** Error of a page that could not be loaded, with a way to try again. */
export function LoadFailed({ onRetry, text }: { onRetry: () => void; text?: string }) {
  const t = useTranslations('business');
  return (
    <div className="flex flex-col items-center gap-4">
      <Notice tone="error">{text ?? t('load_failed')}</Notice>
      <Button variant="primary-outline" onClick={onRetry}>
        {t('retry')}
      </Button>
    </div>
  );
}
