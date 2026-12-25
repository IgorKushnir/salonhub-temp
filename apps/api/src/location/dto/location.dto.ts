import {
  CitySchema,
  CreateCitySchema,
  CreateDistrictSchema,
  CreateLocationSchema,
  DistrictSchema,
  LocationSchema,
  UpdateCitySchema,
  UpdateDistrictSchema,
  UpdateLocationSchema,
} from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class CreateCityDto extends createZodDto(CreateCitySchema) {}
export class UpdateCityDto extends createZodDto(UpdateCitySchema) {}
export class CreateDistrictDto extends createZodDto(CreateDistrictSchema) {}
export class UpdateDistrictDto extends createZodDto(UpdateDistrictSchema) {}
export class CreateLocationDto extends createZodDto(CreateLocationSchema) {}
export class UpdateLocationDto extends createZodDto(UpdateLocationSchema) {}

// Responses
export class CityDto extends createZodDto(CitySchema) {}
export class DistrictDto extends createZodDto(DistrictSchema) {}
export class LocationDto extends createZodDto(LocationSchema) {}
