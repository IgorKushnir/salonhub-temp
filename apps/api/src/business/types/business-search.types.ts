import type { BusinessCard } from '@salonhub/shared';

export type CardRow = Omit<BusinessCard, 'image' | 'procedures'>;
