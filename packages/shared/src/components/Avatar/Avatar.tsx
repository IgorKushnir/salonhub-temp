export interface AvatarProps {
  /** The name of the person. It must also be visible next to the avatar. */
  name: string;
  className?: string;
}

/** Circle with the first letter of a name. Screen readers skip it. */
export function Avatar({ name, className = '' }: AvatarProps) {
  // By characters, not by UTF-16 units.
  const [letter = ''] = name.trim();
  return (
    <span
      aria-hidden="true"
      className={`inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-100 text-base font-semibold text-primary-700 ${className}`}
    >
      {letter.toLocaleUpperCase()}
    </span>
  );
}
