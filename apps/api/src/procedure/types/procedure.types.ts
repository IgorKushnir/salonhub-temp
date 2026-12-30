import type { Procedure } from '../../database/entities';

export type Placement = Pick<Procedure, 'group_id' | 'suggestion_id'>;
