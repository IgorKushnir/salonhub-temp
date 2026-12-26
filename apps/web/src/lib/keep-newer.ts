import type { DefaultValues, FieldValues, Path, UseFormReturn } from 'react-hook-form';

/**
 * Call when a form is sent. The returned function shows the saved values, except in the fields that
 * the user has changed in the meantime: those stay as unsaved changes.
 */
export function keepNewer<T extends FieldValues, Output>({
  getValues,
  setValue,
  reset,
}: Pick<UseFormReturn<T, unknown, Output>, 'getValues' | 'setValue' | 'reset'>) {
  const sent = structuredClone(getValues());
  return (saved: T) => {
    const now = structuredClone(getValues());
    reset(saved as DefaultValues<T>);
    for (const name of Object.keys(now) as Path<T>[]) {
      if (JSON.stringify(now[name]) !== JSON.stringify(sent[name])) {
        setValue(name, now[name], { shouldDirty: true });
      }
    }
  };
}
