'use client';

import type { OwnedBusinessDetails } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { Notice } from '@salonhub/shared/components';
import { useBusinessQuery } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { LoadFailed } from '@/components/LoadFailed';
import { RequireSignIn } from '@/components/RequireSignIn';
import { Link } from '@/i18n/navigation';

export interface BusinessSectionProps {
  business_id: string;
  /** Links back to the home page of the business, or to the list on the home page itself. */
  back: 'business' | 'list';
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

/** Also 400: the address contains something that is not an id. */
const isMissing = (error: unknown) =>
  error instanceof ApiError && (error.status === 404 || error.status === 400);

function Loaded({ business_id, back, children }: BusinessSectionProps) {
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
  return (
    <>
      <nav className="min-w-0 text-sm break-words">
        <span aria-hidden="true">← </span>
        {back === 'list' ? (
          toList
        ) : (
          <Link href={{ pathname: '/businesses/[business_id]', params: { business_id } }}>
            {business.data.name}
          </Link>
        )}
      </nav>
      {children(business.data)}
    </>
  );
}
