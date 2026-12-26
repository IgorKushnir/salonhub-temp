'use client';

import { localizeName, type StaffProcedure } from '@salonhub/shared';
import type { TreeNode } from '@salonhub/shared/components';
import { useLocale, useTranslations } from 'next-intl';

/** Procedures as options of a `TreeSelect`, by category. */
export function useProcedureTree() {
  const t = useTranslations('procedures');
  const locale = useLocale();
  const label = ({ name, status }: StaffProcedure) =>
    status === 'INACTIVE' ? `${name} (${t('inactive').toLowerCase()})` : name;
  const nodes = (procedures: StaffProcedure[]): TreeNode[] => {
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
    return [...branches.values()];
  };
  return { label, nodes };
}
