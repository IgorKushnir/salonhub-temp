import {
  ClientDetailsSchema,
  ClientQuerySchema,
  ClientSchema,
  ClientSelfSchema,
  CreateClientSchema,
  UpdateClientSchema,
} from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class CreateClientDto extends createZodDto(CreateClientSchema) {}
export class UpdateClientDto extends createZodDto(UpdateClientSchema) {}
export class ClientQueryDto extends createZodDto(ClientQuerySchema) {}

// Responses
export class ClientDto extends createZodDto(ClientSchema) {}
export class ClientSelfDto extends createZodDto(ClientSelfSchema) {}
export class ClientDetailsDto extends createZodDto(ClientDetailsSchema) {}
