import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DomainModule } from '../domain.module';
import { CatalogSuggestionController } from './catalog-suggestion.controller';

@Module({
  imports: [AuthModule, DomainModule],
  controllers: [CatalogSuggestionController],
})
export class CatalogSuggestionModule {}
