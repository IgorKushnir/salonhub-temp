import {
  ChangeContactSchema,
  CreateUserSchema,
  PublicUserSchema,
  RegisterUserSchema,
  UpdateUserSchema,
  UserSchema,
} from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class RegisterUserDto extends createZodDto(RegisterUserSchema) {}
export class CreateUserDto extends createZodDto(CreateUserSchema) {}
export class UpdateUserDto extends createZodDto(UpdateUserSchema) {}
export class ChangeContactDto extends createZodDto(ChangeContactSchema) {}

// Responses
export class UserDto extends createZodDto(UserSchema) {}
export class PublicUserDto extends createZodDto(PublicUserSchema) {}
