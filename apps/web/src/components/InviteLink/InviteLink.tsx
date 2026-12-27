'use client';

import { Button, Input, Notice } from '@salonhub/shared/components';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

/** A link that is shown only once, with a button to copy it. */
export function InviteLink({ href, hint }: { href: string; hint: string }) {
  const t = useTranslations('invites');
  const [copied, setCopied] = useState<boolean | null>(null);
  const copy = () => {
    // Missing on an insecure address, where it must not break the page.
    const written = navigator.clipboard?.writeText(href) ?? Promise.reject(new Error('No access'));
    written.then(
      () => setCopied(true),
      () => setCopied(false),
    );
  };
  return (
    <div className="flex flex-col gap-4 rounded-lg bg-primary-50 p-4">
      <Input
        label={t('link')}
        value={href}
        readOnly
        onFocus={(event) => event.target.select()}
        hint={hint}
      />
      <Button onClick={copy}>{t('copy')}</Button>
      {copied ? <Notice tone="success">{t('copied')}</Notice> : null}
      {copied === false ? <Notice tone="error">{t('copy_failed')}</Notice> : null}
    </div>
  );
}
