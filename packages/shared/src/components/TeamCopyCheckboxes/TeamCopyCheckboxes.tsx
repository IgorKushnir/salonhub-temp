'use client';

import type { EmployeeRole } from '../../schemas/employee';
import { Checkbox } from '../Checkbox';

export interface TeamCopyCheckboxesLabels {
  sendAll: string;
  OWNER: string;
  MANAGER: string;
  EMPLOYEE: string;
}

export interface TeamCopyCheckboxesProps {
  value: EmployeeRole[];
  onChange: (value: EmployeeRole[]) => void;
  labels: TeamCopyCheckboxesLabels;
}

const ROLES: EmployeeRole[] = ['OWNER', 'MANAGER', 'EMPLOYEE'];

/** Which staff get a copy of a reminder. "Send to all" ticks or clears every role. */
export function TeamCopyCheckboxes({ value, onChange, labels }: TeamCopyCheckboxesProps) {
  const all = ROLES.every((role) => value.includes(role));
  const some = ROLES.some((role) => value.includes(role));

  return (
    <div className="flex flex-col gap-3">
      <Checkbox
        checked={all}
        indeterminate={!all && some}
        onChange={(checked) => onChange(checked ? [...ROLES] : [])}
      >
        {labels.sendAll}
      </Checkbox>
      {ROLES.map((role) => (
        <div key={role} className="pl-6">
          <Checkbox
            checked={value.includes(role)}
            onChange={(checked) =>
              onChange(
                checked
                  ? ROLES.filter((item) => item === role || value.includes(item))
                  : value.filter((item) => item !== role),
              )
            }
          >
            {labels[role]}
          </Checkbox>
        </div>
      ))}
    </div>
  );
}
