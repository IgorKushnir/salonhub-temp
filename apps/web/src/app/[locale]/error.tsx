'use client';

import { useTranslations } from 'next-intl';
import { LoadFailed } from '@/components/LoadFailed';

/** A page that could not be loaded, for example because the API does not answer. */
export default function PageError({ retry }: { retry: () => void }) {
  const t = useTranslations('site');
  return (
    <main className="px-4 py-12">
      <LoadFailed text={t('error')} onRetry={retry} />
    </main>
  );
}
