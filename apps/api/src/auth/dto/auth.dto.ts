import {
  AuthIdentitySchema,
  AuthResultSchema,
  LoginSchema,
  ProviderLoginSchema,
  RequestOtpSchema,
  VerifyOtpSchema,
} from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class LoginDto extends createZodDto(LoginSchema) {}
export class ProviderLoginDto extends createZodDto(ProviderLoginSchema) {}
export class RequestOtpDto extends createZodDto(RequestOtpSchema) {}
export class VerifyOtpDto extends createZodDto(VerifyOtpSchema) {}

// Responses
export class AuthIdentityDto extends createZodDto(AuthIdentitySchema) {}
export class AuthResultDto extends createZodDto(AuthResultSchema) {}
