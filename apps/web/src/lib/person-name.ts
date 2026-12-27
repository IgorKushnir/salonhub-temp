import { UNKNOWN_LAST_NAME } from '@salonhub/shared';

/** The last name is optional in an account, and an employee may have only its placeholder. */
export const fullName = (person: { first_name: string | null; last_name: string | null }) =>
  [person.first_name, person.last_name === UNKNOWN_LAST_NAME ? null : person.last_name]
    .filter(Boolean)
    .join(' ');
