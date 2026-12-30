import type { EmployeeRole } from '@salonhub/shared';

/** The signed-in person's employee record in the business they are acting on. */
export interface Actor {
  employee_id: string;
  role: EmployeeRole;
}

export interface EmployeeTarget {
  id: string;
  role: EmployeeRole;
}
