'use client';

import type { StaffEmployee } from '@salonhub/shared';
import { Checkbox, Notice } from '@salonhub/shared/components';
import { useTranslations } from 'next-intl';

export interface PerformersFieldProps {
  employees: StaffEmployee[];
  /** Who performs it now. They stay in the list even when they are inactive. */
  saved: string[];
  value: string[];
  onChange: (value: string[]) => void;
}

/** Everyone who can perform a procedure, with a checkbox for each and one for all. */
export function PerformersField({ employees, saved, value, onChange }: PerformersFieldProps) {
  const t = useTranslations('procedure_form');
  const tRole = useTranslations('role');
  const tEmployees = useTranslations('employees');
  const listed = employees.filter(({ id, is_active }) => is_active || saved.includes(id));
  const count = listed.filter(({ id }) => value.includes(id)).length;
  const all = count > 0 && count === listed.length;
  const row = 'min-h-12 py-2 text-base text-text-primary';

  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-1 p-0 text-sm text-text-primary">{t('performers')}</legend>
      {listed.length ? (
        <>
          <Checkbox
            checked={all}
            indeterminate={count > 0 && !all}
            onChange={() => onChange(all ? [] : listed.map(({ id }) => id))}
            className={`${row} border-b border-border font-semibold`}
          >
            {t('all_employees')}
          </Checkbox>
          <ul className="m-0 flex list-none flex-col p-0">
            {listed.map(({ id, first_name, last_name, role, is_active }) => (
              <li key={id}>
                <Checkbox
                  checked={value.includes(id)}
                  onChange={(on) => onChange(on ? [...value, id] : value.filter((v) => v !== id))}
                  className={row}
                >
                  <span className="min-w-0 break-words">
                    {first_name} {last_name}{' '}
                    <span className="block text-sm text-text-secondary">
                      {tRole(role)}
                      {is_active ? '' : ` · ${tEmployees('inactive')}`}
                    </span>
                  </span>
                </Checkbox>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <Notice>{t('no_employees')}</Notice>
      )}
    </fieldset>
  );
}
