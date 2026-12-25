import type { LocalizedName } from '../schemas/common';
import { localizeName } from '../schemas/common';
import type { ProcedureStatus } from '../schemas/procedure';

/** Only an admin approves a `PENDING` procedure; the business switches it on and off afterwards. */
export function canTransitionProcedureStatus(
  from: ProcedureStatus,
  to: ProcedureStatus,
  actor: 'BUSINESS' | 'ADMIN',
): boolean {
  if (from === 'PENDING') return to === 'ACTIVE' && actor === 'ADMIN';
  return (from === 'ACTIVE' && to === 'INACTIVE') || (from === 'INACTIVE' && to === 'ACTIVE');
}

/** A custom name overrides the template's translated name. */
export function procedureName(
  procedure: { custom_name: string | null },
  template: { name: LocalizedName } | null,
  locale: string,
): string {
  return procedure.custom_name ?? (template ? localizeName(template.name, locale) : '');
}

/** An employee's override replaces the procedure default for that employee only. */
export function effectiveProcedure<T extends { price: number | null; duration_min: number }>(
  procedure: T,
  override?: { price: number | null; duration_min: number | null } | null,
): T {
  return {
    ...procedure,
    price: override?.price ?? procedure.price,
    duration_min: override?.duration_min ?? procedure.duration_min,
  };
}
