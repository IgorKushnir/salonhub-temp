import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { AddressSearch } from './address-search';
import { CityController } from './city.controller';
import { CityService } from './city.service';
import { GeoapifyAddressSearch } from './geoapify-address-search';

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [CityController],
  providers: [CityService, { provide: AddressSearch, useClass: GeoapifyAddressSearch }],
})
export class CityModule {}
