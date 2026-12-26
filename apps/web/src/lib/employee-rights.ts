import type { OwnedBusinessDetails, StaffEmployee } from '@salonhub/shared';

/** What the user may do with one employee. The API checks the same rules. */
export function employeeRights(
  { type, my_role }: Pick<OwnedBusinessDetails, 'type' | 'my_role'>,
  { role, user_id }: Pick<StaffEmployee, 'role' | 'user_id'>,
  my_user_id: string,
) {
  const own = user_id === my_user_id;
  const owner = role === 'OWNER';
  const details = my_role === 'OWNER' || (my_role === 'MANAGER' && !owner);
  return {
    details,
    /** Role, status, invite and deletion: never of the owner or of oneself. */
    membership: details && !owner && !own,
    /** Clients of a solo master can only book the owner. */
    bookable: details && !(type === 'MASTER' && owner),
    hours: details || own,
  };
}
