'use client';

import type { OwnedBusinessDetails, StaffEmployee } from '@salonhub/shared';
import {
  useDeleteEmployeeMutation,
  useEmployeeQuery,
  useMeQuery,
  useProceduresQuery,
} from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { BusinessSection } from '@/components/BusinessSection';
import { DeleteButton } from '@/components/DeleteButton';
import { ImagesPanel } from '@/components/ImagesPanel';
import { QueryLoader } from '@/components/QueryLoader';
import { useRouter } from '@/i18n/navigation';
import { useEmployeeErrorMessage } from '@/lib/employee-errors';
import { employeeRights } from '@/lib/employee-rights';
import { EmployeeForm } from './EmployeeForm';
import { InviteBlock } from './InviteBlock';

export function NewEmployee({ business_id }: { business_id: string }) {
  return (
    <BusinessSection business_id={business_id} back="employees" managersOnly>
      {(business) => <Create business={business} />}
    </BusinessSection>
  );
}

export function EditEmployee({
  business_id,
  employee_id,
}: {
  business_id: string;
  employee_id: string;
}) {
  return (
    <BusinessSection business_id={business_id} back="employees">
      {(business) => <Edit key={employee_id} business={business} employee_id={employee_id} />}
    </BusinessSection>
  );
}

const EVERYTHING = { details: true, membership: true, bookable: true, hours: true };

function Create({ business }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('business');
  const procedures = useProceduresQuery(business.id);
  return (
    <QueryLoader queries={[procedures]} notFound={t('not_found')}>
      {(all) => <EmployeeForm business={business} procedures={all} rights={EVERYTHING} />}
    </QueryLoader>
  );
}

function Edit({ business, employee_id }: { business: OwnedBusinessDetails; employee_id: string }) {
  const t = useTranslations('employee_form');
  const procedures = useProceduresQuery(business.id);
  const employee = useEmployeeQuery(business.id, employee_id);
  const me = useMeQuery();
  return (
    <QueryLoader queries={[procedures, employee, me]} notFound={t('not_found')}>
      {(all, saved, user) => {
        const rights = employeeRights(business, saved, user.id);
        return (
          <>
            <EmployeeForm business={business} procedures={all} employee={saved} rights={rights} />
            {rights.details ? (
              <ImagesPanel
                owner={{ business_id: business.id, owner_type: 'EMPLOYEE', owner_id: saved.id }}
                kind="AVATAR"
                name={saved.first_name}
              />
            ) : null}
            {rights.membership ? (
              <>
                <InviteBlock business={business} employee={saved} />
                <DeleteEmployee business={business} employee={saved} />
              </>
            ) : null}
          </>
        );
      }}
    </QueryLoader>
  );
}

function DeleteEmployee({
  business,
  employee,
}: {
  business: OwnedBusinessDetails;
  employee: StaffEmployee;
}) {
  const t = useTranslations('employee_form');
  const router = useRouter();
  const errorMessage = useEmployeeErrorMessage(business.timezone);
  const remove = useDeleteEmployeeMutation(business.id, employee.id, { errorMessage });
  return (
    <DeleteButton
      label={t('delete')}
      title={t('delete_title')}
      text={t('delete_text', { name: `${employee.first_name} ${employee.last_name}` })}
      mutation={remove}
      onDeleted={() =>
        router.replace({
          pathname: '/businesses/[business_id]/employees',
          params: { business_id: business.id },
        })
      }
    />
  );
}
