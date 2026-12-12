// Keep in sync with theme.css (Tailwind purple / pink / gray palettes).
export const colors = {
  primary: '#9333ea', // purple-600
  secondary: '#ec4899', // pink-500
  textPrimary: '#111827', // gray-900
  textSecondary: '#4b5563', // gray-600
} as const;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

export const radii = { sm: 4, md: 8, lg: 16 } as const;

export const tokens = { colors, spacing, radii } as const;
export type Tokens = typeof tokens;
