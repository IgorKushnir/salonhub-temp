/** `1000.5` → `100050`. Rounds, because `1000.1 * 100` is not an integer in floating point. */
export const toMinorUnits = (amount: number): number => Math.round(amount * 100);

/** `100050` → `1000.5`, for a field where the user edits an amount. */
export const fromMinorUnits = (amount: number): number => amount / 100;
