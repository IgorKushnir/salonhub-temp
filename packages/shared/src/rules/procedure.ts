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
