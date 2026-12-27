'use client';

import type { OwnedBusinessDetails } from '@salonhub/shared';
import { Icon, Notice } from '@salonhub/shared/components';
import { useBusinessQuery } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { type ReactNode, useContext } from 'react';
import { createPortal } from 'react-dom';
import { LoadFailed } from '@/components/LoadFailed';
import { PageSlotsContext } from '@/components/PageSlots';
import { RequireSignIn } from '@/components/RequireSignIn';
import { Link } from '@/i18n/navigation';
import { isMissing } from '@/lib/is-missing';

export interface BusinessSectionProps {
  business_id: string;
  /** The page to link back to: the home page of the business, one of its lists, or all businesses. */
  back: 'business' | 'procedures' | 'employees' | 'clients' | 'list';
  /** The page is for the owner and managers; others see that they have no access. */
  managersOnly?: boolean;
  children: (business: OwnedBusinessDetails) => ReactNode;
}

/** Loads one business for a signed-in user who works in it. */
export function BusinessSection(props: BusinessSectionProps) {
  return (
    <RequireSignIn>
      <Loaded {...props} />
    </RequireSignIn>
  );
}

function Loaded({ business_id, back, managersOnly = false, children }: BusinessSectionProps) {
  const t = useTranslations('business');
  const business = useBusinessQuery(business_id);
  const slot = useContext(PageSlotsContext).back;
  const toList = <Link href="/businesses">{t('to_list')}</Link>;

  if (isMissing(business.error)) {
    return (
      <div className="flex flex-col items-center gap-4">
        <Notice tone="error">{t('not_found')}</Notice>
        {toList}
      </div>
    );
  }
  if (!business.data) {
    return business.isError ? <LoadFailed onRetry={() => void business.refetch()} /> : null;
  }
  const params = { business_id };
  const toHome = (
    <Link href={{ pathname: '/businesses/[business_id]', params }}>{business.data.name}</Link>
  );
  if (managersOnly && business.data.my_role === 'EMPLOYEE') {
    return (
      <div className="flex flex-col items-center gap-4 break-words">
        <Notice tone="error">{t('no_access')}</Notice>
        {toHome}
      </div>
    );
  }
  const target =
    back === 'list'
      ? { href: '/businesses' as const, label: t('to_list') }
      : back === 'business'
        ? {
            href: { pathname: '/businesses/[business_id]' as const, params },
            label: business.data.name,
          }
        : {
            href: { pathname: `/businesses/[business_id]/${back}` as const, params },
            label: t(`to_${back}`),
          };
  return (
    <>
      {slot === undefined ? (
        <nav className="flex min-w-0 items-center gap-1 text-sm break-words">
          <Icon name="arrow-left" className="size-4" />
          <Link href={target.href}>{target.label}</Link>
        </nav>
      ) : slot ? (
        createPortal(
          <Link
            href={target.href}
            aria-label={target.label}
            title={target.label}
            className="flex size-8 items-center justify-center rounded-lg text-text-primary hover:bg-primary-50"
          >
            <Icon name="arrow-left" />
          </Link>,
          slot,
        )
      ) : null}
      {children(business.data)}
    </>
  );
}
