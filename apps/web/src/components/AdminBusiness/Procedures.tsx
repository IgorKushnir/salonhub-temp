import { type AdminBusinessDetails, type AdminProcedure, localizeName } from '@salonhub/shared';
import { Badge } from '@salonhub/shared/components';
import { useLocale, useTranslations } from 'next-intl';
import { fullName } from '@/lib/person-name';
import { useProcedureText } from '@/lib/procedure-text';

/** Procedures below their category and group, in the order of the answer. */
function groupProcedures(procedures: AdminProcedure[]) {
  const groups = new Map<string, AdminProcedure[]>();
  for (const procedure of procedures) {
    const { id } = procedure.group;
    groups.set(id, [...(groups.get(id) ?? []), procedure]);
  }
  return [...groups.values()];
}

export function Procedures({ business }: { business: AdminBusinessDetails }) {
  const t = useTranslations('admin_business');
  const locale = useLocale();
  const text = useProcedureText(business.currency);
  if (!business.procedures.length) return <p className="m-0">{t('no_procedures')}</p>;
  const names = new Map(business.employees.map((employee) => [employee.id, fullName(employee)]));
  return groupProcedures(business.procedures).map((procedures) => {
    const { category, group } = procedures[0]!;
    return (
      <div key={group.id} className="flex flex-col gap-2">
        <h3 className="m-0 text-base font-semibold">
          {localizeName(category.name, locale)} · {localizeName(group.name, locale)}
        </h3>
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {procedures.map((procedure) => {
            const performers = procedure.employee_ids.map((id) => names.get(id)).filter(Boolean);
            return (
              <li key={procedure.id} className="flex flex-col items-start gap-1">
                <span>{procedure.name}</span>
                <span className="text-sm text-text-secondary">
                  {text.duration(procedure.duration_min)} · {text.price(procedure)}
                </span>
                <span className="text-sm text-text-secondary">
                  {performers.length
                    ? t('performed_by', { names: performers.join(', ') })
                    : t('nobody')}
                </span>
                {procedure.status === 'ACTIVE' ? null : <Badge>{t('inactive')}</Badge>}
                {procedure.online_booking ? null : <Badge>{t('offline')}</Badge>}
              </li>
            );
          })}
        </ul>
      </div>
    );
  });
}
