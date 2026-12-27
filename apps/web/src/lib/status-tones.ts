import type { BusinessStatus } from '@salonhub/shared';
import type { BadgeTone } from '@salonhub/shared/components';

export const STATUS_TONES: Record<BusinessStatus, BadgeTone> = {
  DRAFT: 'neutral',
  PENDING_REVIEW: 'primary',
  PUBLISHED: 'success',
  REJECTED: 'danger',
  HIDDEN: 'danger',
};
