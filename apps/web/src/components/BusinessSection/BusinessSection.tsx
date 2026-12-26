'use client';

import type { OwnedBusinessDetails } from '@salonhub/shared';
import { Notice } from '@salonhub/shared/components';
import { useBusinessQuery } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { LoadFailed } from '@/components/LoadFailed';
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
  return (
    <>
      <nav className="min-w-0 text-sm break-words">
        <span aria-hidden="true">← </span>
        {back === 'list' ? toList : null}
        {back === 'business' ? toHome : null}
        {back !== 'list' && back !== 'business' ? (
          <Link href={{ pathname: `/businesses/[business_id]/${back}`, params }}>
            {t(`to_${back}`)}
          </Link>
        ) : null}
      </nav>
      {children(business.data)}
    </>
  );
}
