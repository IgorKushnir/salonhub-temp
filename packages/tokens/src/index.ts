export const colors = {
  primary: '#7c3aed',
  background: '#ffffff',
  foreground: '#0f172a',
  muted: '#64748b',
} as const;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

export const radii = { sm: 4, md: 8, lg: 16 } as const;

export const tokens = { colors, spacing, radii } as const;
export type Tokens = typeof tokens;
