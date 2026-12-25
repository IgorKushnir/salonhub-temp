import { RefreshSessionSchema, SessionSchema, TokenPairSchema } from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class RefreshSessionDto extends createZodDto(RefreshSessionSchema) {}

// Responses
export class TokenPairDto extends createZodDto(TokenPairSchema) {}
export class SessionDto extends createZodDto(SessionSchema) {}
