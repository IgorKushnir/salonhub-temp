import { CatalogSuggestionSchema, CreateCatalogSuggestionSchema } from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

export class CreateCatalogSuggestionDto extends createZodDto(CreateCatalogSuggestionSchema) {}
export class CatalogSuggestionDto extends createZodDto(CatalogSuggestionSchema) {}
