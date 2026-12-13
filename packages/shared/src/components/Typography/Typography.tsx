import type { ElementType, HTMLAttributes } from 'react';

export type TypographyVariant =
  | 'title-xl'
  | 'title-l'
  | 'title-m'
  | 'title-s'
  | 'paragraph-l'
  | 'paragraph-m';

export type TypographyColor = 'primary' | 'secondary' | 'muted';

type TypographyElement = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'p' | 'span' | 'div' | 'label';

interface VariantSpec {
  /** Default element; override with `as` when the document outline needs another level. */
  element: TypographyElement;
  className: string;
  color: TypographyColor;
}

// Sizes come from the `--text-*` tokens in packages/tokens/theme.css.
const variants: Record<TypographyVariant, VariantSpec> = {
  'title-xl': { element: 'h1', className: 'text-title-xl font-semibold', color: 'primary' },
  'title-l': { element: 'h2', className: 'text-title-l font-semibold', color: 'primary' },
  'title-m': { element: 'h3', className: 'text-title-m font-semibold', color: 'primary' },
  'title-s': { element: 'h4', className: 'text-title-s font-medium uppercase', color: 'muted' },
  'paragraph-l': { element: 'p', className: 'text-paragraph-l font-normal', color: 'primary' },
  'paragraph-m': { element: 'p', className: 'text-paragraph-m font-normal', color: 'primary' },
};

const colors: Record<TypographyColor, string> = {
  primary: 'text-text-primary',
  secondary: 'text-text-secondary',
  muted: 'text-text-muted',
};

export interface TypographyProps extends HTMLAttributes<HTMLElement> {
  variant?: TypographyVariant;
  /** Rendered element. Defaults depend on the variant (title-xl → h1 … paragraph → p). */
  as?: TypographyElement;
  /** Overrides the variant's default colour. */
  color?: TypographyColor;
}

export function Typography({
  variant = 'paragraph-l',
  as,
  color,
  className = '',
  ...props
}: TypographyProps) {
  const spec = variants[variant];
  const Component: ElementType = as ?? spec.element;
  return <Component className={`m-0 ${spec.className} ${colors[color ?? spec.color]} ${className}`} {...props} />;
}
