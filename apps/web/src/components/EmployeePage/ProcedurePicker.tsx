'use client';

import { localizeName, type OwnedBusinessDetails, type StaffProcedure } from '@salonhub/shared';
import { Button, Notice, TreeSelect, type TreeNode } from '@salonhub/shared/components';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { useProcedureText } from '@/lib/procedure-text';

export interface ProcedurePickerProps {
  business: OwnedBusinessDetails;
  procedures: StaffProcedure[];
  value: string[];
  onChange: (value: string[]) => void;
}

/** Choice of the procedures an employee performs, one by one or a whole category. */
export function ProcedurePicker({ business, procedures, value, onChange }: ProcedurePickerProps) {
  const t = useTranslations('employee_form');
  const tProcedures = useTranslations('procedures');
  const locale = useLocale();
  const text = useProcedureText(business.currency);

  if (!procedures.length) {
    return (
      <div className="flex flex-col items-center gap-4">
        <Notice>{t('no_procedures')}</Notice>
        {business.my_role === 'EMPLOYEE' ? null : (
          <Link
            href={{
              pathname: '/businesses/[business_id]/procedures/new',
              params: { business_id: business.id },
            }}
          >
            {tProcedures('create_first')}
          </Link>
        )}
      </div>
    );
  }

  const label = ({ name, status }: StaffProcedure) =>
    status === 'INACTIVE' ? `${name} (${tProcedures('inactive').toLowerCase()})` : name;
  const branches = new Map<string, TreeNode & { children: TreeNode[] }>();
  for (const procedure of procedures) {
    const { id, name } = procedure.category;
    const branch = branches.get(id) ?? {
      value: id,
      label: localizeName(name, locale),
      children: [],
    };
    branch.children.push({ value: procedure.id, label: label(procedure) });
    branches.set(id, branch);
  }
  const chosen = procedures.filter(({ id }) => value.includes(id));

  return (
    <>
      <TreeSelect
        aria-label={t('choose_procedures')}
        nodes={[...branches.values()]}
        value={value}
        onChange={onChange}
        searchPlaceholder={tProcedures('search')}
        emptyLabel={tProcedures('nothing_found')}
        renderValue={() => t('choose_procedures')}
      />
      <div className="flex min-h-10 items-center justify-between gap-4">
        <span role="status">{t('chosen', { count: chosen.length })}</span>
        {chosen.length ? (
          <Button variant="ghost" onClick={() => onChange([])}>
            {t('clear')}
          </Button>
        ) : null}
      </div>
      {chosen.length ? (
        <ul aria-label={t('chosen_list')} className="m-0 flex list-none flex-col p-0">
          {chosen.map((procedure) => (
            <li
              key={procedure.id}
              className="flex justify-between gap-4 border-b border-border py-3 last:border-b-0"
            >
              <span className="min-w-0 break-words">{label(procedure)}</span>
              <span className="shrink-0">{text.price(procedure)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
