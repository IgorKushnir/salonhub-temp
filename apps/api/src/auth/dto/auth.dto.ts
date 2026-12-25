import { AuthIdentitySchema, RequestOtpSchema, VerifyOtpSchema } from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class RequestOtpDto extends createZodDto(RequestOtpSchema) {}
export class VerifyOtpDto extends createZodDto(VerifyOtpSchema) {}

// Responses
export class AuthIdentityDto extends createZodDto(AuthIdentitySchema) {}
