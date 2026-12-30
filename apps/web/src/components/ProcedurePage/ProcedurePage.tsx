'use client';

import type { OwnedBusinessDetails } from '@salonhub/shared';
import {
  useCatalogQuery,
  useDeleteProcedureMutation,
  useEmployeesQuery,
  useProcedureQuery,
} from '@salonhub/shared/queries';
import { useLocale, useTranslations } from 'next-intl';
import { BusinessSection } from '@/components/BusinessSection';
import { DeleteButton } from '@/components/DeleteButton';
import { ImagesPanel } from '@/components/ImagesPanel';
import { QueryLoader } from '@/components/QueryLoader';
import { useRouter } from '@/i18n/navigation';
import { ProcedureForm } from './ProcedureForm';

export function NewProcedure({ business_id }: { business_id: string }) {
  return (
    <BusinessSection business_id={business_id} back="procedures" managersOnly>
      {(business) => <Create business={business} />}
    </BusinessSection>
  );
}

export function EditProcedure({
  business_id,
  procedure_id,
}: {
  business_id: string;
  procedure_id: string;
}) {
  return (
    <BusinessSection business_id={business_id} back="procedures" managersOnly>
      {(business) => <Edit key={procedure_id} business={business} procedure_id={procedure_id} />}
    </BusinessSection>
  );
}

function Create({ business }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('business');
  const catalog = useCatalogQuery(useLocale());
  const employees = useEmployeesQuery(business.id);
  return (
    <QueryLoader queries={[catalog, employees]} notFound={t('not_found')}>
      {(tree, staff) => <ProcedureForm business={business} catalog={tree} employees={staff} />}
    </QueryLoader>
  );
}

function Edit({
  business,
  procedure_id,
}: {
  business: OwnedBusinessDetails;
  procedure_id: string;
}) {
  const t = useTranslations('procedure_form');
  const catalog = useCatalogQuery(useLocale());
  const employees = useEmployeesQuery(business.id);
  const procedure = useProcedureQuery(business.id, procedure_id);
  return (
    <QueryLoader queries={[catalog, employees, procedure]} notFound={t('not_found')}>
      {(tree, staff, saved) => (
        <>
          <ProcedureForm business={business} catalog={tree} employees={staff} procedure={saved} />
          <ImagesPanel
            owner={{ business_id: business.id, owner_type: 'PROCEDURE', owner_id: saved.id }}
            kind="GALLERY"
            name={saved.name}
          />
          <DeleteProcedure business_id={business.id} id={saved.id} name={saved.name} />
        </>
      )}
    </QueryLoader>
  );
}

function DeleteProcedure({
  business_id,
  id,
  name,
}: {
  business_id: string;
  id: string;
  name: string;
}) {
  const t = useTranslations('procedure_form');
  const router = useRouter();
  const remove = useDeleteProcedureMutation(business_id, id);
  return (
    <DeleteButton
      label={t('delete')}
      title={t('delete_title')}
      text={t('delete_text', { name })}
      mutation={remove}
      onDeleted={() =>
        router.replace({
          pathname: '/businesses/[business_id]/procedures',
          params: { business_id },
        })
      }
    />
  );
}
