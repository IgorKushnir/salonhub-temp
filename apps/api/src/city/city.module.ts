import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RepositoriesModule } from '../repositories.module';
import { AddressSearch } from './address-search';
import { CityController } from './city.controller';
import { CityService } from './city.service';
import { GeoapifyAddressSearch } from './geoapify-address-search';

@Module({
  imports: [AuthModule, RepositoriesModule],
  controllers: [CityController],
  providers: [CityService, { provide: AddressSearch, useClass: GeoapifyAddressSearch }],
})
export class CityModule {}
