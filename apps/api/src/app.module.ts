import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module';
import { BusinessModule } from './business/business.module';
import { CatalogModule } from './catalog/catalog.module';
import { CityModule } from './city/city.module';
import { DomainModule } from './domain.module';
import { HealthController } from './health.controller';
import { UserModule } from './user/user.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../../.env'] }),
    DomainModule,
    AuthModule,
    BusinessModule,
    CatalogModule,
    CityModule,
    UserModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
