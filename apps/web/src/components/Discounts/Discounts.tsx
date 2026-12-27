'use client';

import type { Discount, SaveDiscountsInput } from '@salonhub/shared';
import { DiscountListEditor, Notice, Typography } from '@salonhub/shared/components';
import { useDiscountsQuery, useSaveDiscountsMutation } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { BusinessSection } from '@/components/BusinessSection';
import { LoadFailed } from '@/components/LoadFailed';
import { useErrorMessage } from '@/lib/form-errors';

/** The list of ready discounts of a business, for the owner and managers. */
export function Discounts({ business_id }: { business_id: string }) {
  return (
    <BusinessSection business_id={business_id} back="business" managersOnly>
      {(business) => <DiscountsList key={business.id} business_id={business.id} />}
    </BusinessSection>
  );
}

function DiscountsList({ business_id }: { business_id: string }) {
  const list = useDiscountsQuery(business_id);
  if (list.isError) return <LoadFailed onRetry={() => void list.refetch()} />;
  if (!list.data) return null;
  return <Editor business_id={business_id} saved={list.data} />;
}

/** Mounted once the list is loaded, so that its rows start from the saved values. */
function Editor({ business_id, saved }: { business_id: string; saved: Discount[] }) {
  const t = useTranslations('discounts');
  const save = useSaveDiscountsMutation(business_id);
  const errorMessage = useErrorMessage();
  const initial: SaveDiscountsInput['discounts'] = saved.map(({ name, type, size }) => ({
    name,
    type,
    size,
  }));

  return (
    <div className="flex flex-col gap-6">
      <Typography variant="paragraph-m" className="text-text-secondary">
        {t('intro')}
      </Typography>
      <Typography variant="paragraph-m" className="text-text-secondary">
        {t('hint')}
      </Typography>
      <DiscountListEditor
        initial={initial}
        saving={save.isPending}
        error={save.isError ? errorMessage(save.error) : undefined}
        onSave={(input) => save.mutate(input)}
        labels={{
          name: t('name'),
          size: t('size'),
          type: t('type'),
          percent: t('percent'),
          fixed: t('fixed'),
          remove: t('remove'),
          add: t('add'),
          save: t('save'),
          saving: t('saving'),
          empty: t('empty'),
          nameInvalid: t('name_invalid'),
          sizeInvalid: t('size_invalid'),
          duplicate: t('duplicate'),
        }}
      />
      {save.isSuccess && !save.isPending ? <Notice>{t('saved')}</Notice> : null}
    </div>
  );
}
