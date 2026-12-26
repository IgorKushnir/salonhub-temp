'use client';

import type { OwnedBusinessDetails } from '@salonhub/shared';
import {
  Button,
  ConfirmModal,
  InfoCard,
  Notice,
  Select,
  Stepper,
  Typography,
} from '@salonhub/shared/components';
import { useDeleteBusinessMutation, useMyBusinessesQuery } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { type ComponentProps, type ReactNode, useEffect, useState } from 'react';
import { BusinessSection } from '@/components/BusinessSection';
import { Link, useRouter } from '@/i18n/navigation';
import { useErrorMessage } from '@/lib/form-errors';

type Href = ComponentProps<typeof Link>['href'];

export function BusinessHome({ business_id }: { business_id: string }) {
  return (
    <BusinessSection business_id={business_id} back="list">
      {(business) => <Home key={business.id} business={business} />}
    </BusinessSection>
  );
}

function Home({ business }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('business_home');
  const { id, name, description, location, working_hours } = business;
  const card = (
    section: 'info' | 'location' | 'working_hours',
    pathname: `/businesses/[business_id]/${'info' | 'location' | 'working-hours'}`,
    filled: boolean,
    details?: ReactNode,
  ) => (
    <InfoCard<Href>
      title={t(section)}
      href={{ pathname, params: { business_id: id } }}
      linkComponent={Link}
    >
      <span className={filled ? undefined : 'text-text-secondary'}>
        {t(filled ? 'filled' : 'not_filled')}
      </span>
      {details ? <span className="mt-1 block text-sm break-words">{details}</span> : null}
    </InfoCard>
  );

  return (
    <>
      <Typography variant="title-l" as="h1" className="text-center break-words">
        {name}
      </Typography>
      <Switcher business={business} />
      <Status status={business.status} />
      <div className="flex flex-col gap-4">
        {card('info', '/businesses/[business_id]/info', description !== null)}
        {card(
          'location',
          '/businesses/[business_id]/location',
          location !== null,
          location?.address,
        )}
        {card('working_hours', '/businesses/[business_id]/working-hours', working_hours.length > 0)}
      </div>
      <DeleteBusiness business={business} />
    </>
  );
}

/** Opens another business. Not shown to the owner of a single one. */
function Switcher({ business }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('business_home');
  const router = useRouter();
  const list = useMyBusinessesQuery();
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = list;
  useEffect(() => {
    if (hasNextPage && !isFetching && !isFetchNextPageError) void fetchNextPage();
  }, [hasNextPage, isFetching, isFetchNextPageError, fetchNextPage]);
  const others = (list.data?.pages ?? [])
    .flatMap((page) => page.items)
    .filter(({ id }) => id !== business.id);

  if (!others.length) return null;
  return (
    <Select
      aria-label={t('switch')}
      options={[business, ...others].map(({ id, name }) => ({ value: id, label: name }))}
      value={business.id}
      onChange={(business_id) => {
        if (business_id === business.id) return;
        router.push({ pathname: '/businesses/[business_id]', params: { business_id } });
      }}
    />
  );
}

const STEPS = ['DRAFT', 'PENDING_REVIEW', 'PUBLISHED'] as const;

function Status({ status }: Pick<OwnedBusinessDetails, 'status'>) {
  const t = useTranslations('business_home');
  const tStatus = useTranslations('business.status');
  if (status === 'REJECTED' || status === 'HIDDEN') {
    return (
      <Notice>
        <strong>{tStatus(status)}.</strong> {t(status === 'REJECTED' ? 'rejected' : 'hidden')}
      </Notice>
    );
  }
  return (
    <Stepper
      aria-label={t('progress')}
      steps={STEPS.map((key) => ({ key, label: tStatus(key) }))}
      current={status}
      completeLabel={t('completed')}
      className="justify-center"
    />
  );
}

function DeleteBusiness({ business: { id, name } }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('business_home');
  const router = useRouter();
  const remove = useDeleteBusinessMutation(id);
  const errorMessage = useErrorMessage();
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="flex flex-col gap-4 border-t border-border pt-8">
      <Button size="l" full variant="destructive-outline" onClick={() => setConfirming(true)}>
        {t('delete')}
      </Button>
      <Notice tone="error">{errorMessage(remove.error)}</Notice>
      <ConfirmModal
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() =>
          remove.mutate(undefined, {
            onSuccess: () => router.replace('/businesses'),
            onError: () => setConfirming(false),
          })
        }
        title={t('delete_title')}
        description={<span className="break-words">{t('delete_text', { name })}</span>}
        confirmLabel={t('delete_confirm')}
        cancelLabel={t('cancel')}
        closeLabel={t('close')}
        destructive
        loading={remove.isPending || remove.isSuccess}
      />
    </div>
  );
}
