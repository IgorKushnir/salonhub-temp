'use client';

import { Button, Icon, Input, Notice } from '@salonhub/shared/components';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

export interface ShareButtonProps {
  title: string;
  /** The address in the language of the page, without parameters. */
  url: string;
}

const isCancelled = (error: unknown) => (error as Error | null)?.name === 'AbortError';

/** Opens the share menu of the device. Without one it copies the address. */
export function ShareButton({ title, url }: ShareButtonProps) {
  const t = useTranslations('public_business');
  const [result, setResult] = useState<'copied' | 'failed' | null>(null);

  const share = async () => {
    setResult(null);
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        if (isCancelled(error)) return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setResult('copied');
    } catch {
      setResult('failed');
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        aria-label={t('share')}
        onClick={() => void share()}
        className="text-primary"
      >
        <Icon name="share" className="size-6" />
      </Button>
      {result === 'copied' ? <Notice tone="success">{t('copied')}</Notice> : null}
      {result === 'failed' ? (
        <div role="alert" className="w-full">
          <Input
            label={t('copy_failed')}
            value={url}
            readOnly
            onFocus={(event) => event.target.select()}
          />
        </div>
      ) : null}
    </>
  );
}
