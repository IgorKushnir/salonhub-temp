import { type User as UserView, UserSchema } from '@salonhub/shared';
import type { User } from '../database/entities';

/** The private view: the contract drops hashes and other server-only columns. */
export const toUserView = (user: User): UserView =>
  UserSchema.parse({
    ...user,
    created_at: user.created_at.toISOString(),
    updated_at: user.updated_at.toISOString(),
  });
