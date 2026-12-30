import globals from 'globals';
import base from './base.js';

export default [
  ...base,
  {
    languageOptions: { globals: { ...globals.node, ...globals.jest } },
    rules: {
      '@typescript-eslint/no-extraneous-class': 'off',
      '@typescript-eslint/consistent-type-imports': 'off',
    },
  },
  {
    files: ['src/**/*.ts'],
    ignores: ['src/test/**', 'src/database/migrations/**', '**/*.test.ts'],
    rules: {
      '@typescript-eslint/explicit-member-accessibility': [
        'error',
        { overrides: { constructors: 'off', properties: 'off' } },
      ],
    },
  },
];
