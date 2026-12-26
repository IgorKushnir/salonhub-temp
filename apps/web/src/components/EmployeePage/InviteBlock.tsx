'use client';

import { htmlLang } from '@salonhub/internationalization';
import type { OwnedBusinessDetails, StaffEmployee } from '@salonhub/shared';
import { Button, Input, Notice, Typography } from '@salonhub/shared/components';
import { useCreateInviteMutation, useRevokeInviteMutation } from '@salonhub/shared/queries';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { getPathname } from '@/i18n/navigation';
import { useErrorMessage } from '@/lib/form-errors';

/** Gives the employee access with their own account. */
export function InviteBlock({
  business,
  employee,
}: {
  business: OwnedBusinessDetails;
  employee: StaffEmployee;
}) {
  const t = useTranslations('invites');
  const locale = useLocale();
  const errorMessage = useErrorMessage();
  const create = useCreateInviteMutation(business.id, employee.id);
  const revoke = useRevokeInviteMutation(business.id, employee.id);
  const { invite } = employee;
  const pending = invite?.status === 'PENDING' ? invite : null;
  // The link exists only in the answer to the request that created it.
  const created = create.data && create.data.id === pending?.id ? create.data : null;

  const content = () => {
    if (employee.user_id) return <p className="m-0">{t('joined')}</p>;
    if (!employee.is_active) return <p className="m-0">{t('inactive')}</p>;
    if (!employee.email) return <p className="m-0">{t('no_email')}</p>;
    const until = (date: string) =>
      new Intl.DateTimeFormat(htmlLang[locale], {
        dateStyle: 'long',
        timeStyle: 'short',
        timeZone: business.timezone,
      }).format(new Date(date));
    return (
      <>
        <p className="m-0">
          {pending
            ? t('pending', { email: pending.email, date: until(pending.expires_at) })
            : t(invite?.status === 'EXPIRED' ? 'expired' : 'none')}
        </p>
        {created ? (
          <InviteLink
            key={created.token}
            href={
              window.location.origin +
              getPathname({
                locale,
                href: { pathname: '/invite/[token]', params: { token: created.token } },
              })
            }
          />
        ) : null}
        <Notice tone="error">{errorMessage(create.error ?? revoke.error)}</Notice>
        <div className="flex flex-wrap gap-4">
          <Button
            variant="primary-outline"
            disabled={create.isPending}
            onClick={() => {
              revoke.reset();
              create.mutate();
            }}
          >
            {t(pending ? 'create_again' : 'create')}
          </Button>
          {pending ? (
            <Button
              variant="destructive-outline"
              disabled={revoke.isPending}
              onClick={() => {
                create.reset();
                revoke.mutate();
              }}
            >
              {t('revoke')}
            </Button>
          ) : null}
        </div>
      </>
    );
  };

  return (
    <section className="flex min-w-0 flex-col gap-4 border-t border-border pt-8 break-words">
      <Typography variant="title-m" as="h2">
        {t('title')}
      </Typography>
      {content()}
    </section>
  );
}

function InviteLink({ href }: { href: string }) {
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
        hint={t('link_hint')}
      />
      <Button onClick={copy}>{t('copy')}</Button>
      {copied ? <Notice tone="success">{t('copied')}</Notice> : null}
      {copied === false ? <Notice tone="error">{t('copy_failed')}</Notice> : null}
    </div>
  );
}
