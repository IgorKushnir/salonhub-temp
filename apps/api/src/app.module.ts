import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module';
import { BusinessModule } from './business/business.module';
import { CatalogSuggestionModule } from './catalog-suggestion/catalog-suggestion.module';
import { CatalogModule } from './catalog/catalog.module';
import { CityModule } from './city/city.module';
import { DomainModule } from './domain.module';
import { EmployeeModule } from './employee/employee.module';
import { HealthController } from './health.controller';
import { ProcedureModule } from './procedure/procedure.module';
import { UserModule } from './user/user.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../../.env'] }),
    DomainModule,
    AuthModule,
    BusinessModule,
    CatalogModule,
    CatalogSuggestionModule,
    CityModule,
    EmployeeModule,
    ProcedureModule,
    UserModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
