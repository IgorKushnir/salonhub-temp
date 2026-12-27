import {
  AddressQuerySchema,
  AddressSuggestionSchema,
  CityQuerySchema,
  CitySchema,
  CityWithCountSchema,
  CityWithDistrictsSchema,
  CreateCitySchema,
  CreateDistrictSchema,
  DistrictSchema,
  LocationSchema,
  SetLocationSchema,
  UpdateCitySchema,
  UpdateDistrictSchema,
} from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class CreateCityDto extends createZodDto(CreateCitySchema) {}
export class UpdateCityDto extends createZodDto(UpdateCitySchema) {}
export class CreateDistrictDto extends createZodDto(CreateDistrictSchema) {}
export class UpdateDistrictDto extends createZodDto(UpdateDistrictSchema) {}
export class SetLocationDto extends createZodDto(SetLocationSchema) {}
export class AddressQueryDto extends createZodDto(AddressQuerySchema) {}
export class CityQueryDto extends createZodDto(CityQuerySchema) {}

// Responses
export class AddressSuggestionDto extends createZodDto(AddressSuggestionSchema) {}
export class CityDto extends createZodDto(CitySchema) {}
export class CityWithCountDto extends createZodDto(CityWithCountSchema) {}
export class CityWithDistrictsDto extends createZodDto(CityWithDistrictsSchema) {}
export class DistrictDto extends createZodDto(DistrictSchema) {}
export class LocationDto extends createZodDto(LocationSchema) {}
