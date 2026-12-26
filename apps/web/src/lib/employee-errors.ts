'use client';

import { useVisitsInTheWayMessage } from '@/lib/visits-in-the-way';

/** Like `useErrorMessage`, but also tells which visits prevent a change of an employee. */
export const useEmployeeErrorMessage = (timeZone: string) =>
  useVisitsInTheWayMessage('employees', timeZone);
