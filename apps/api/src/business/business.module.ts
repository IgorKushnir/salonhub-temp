import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DomainModule } from '../domain.module';
import { BusinessController } from './business.controller';
import { PublicBusinessController } from './public-business.controller';

/** The public paths come first: `by-slug` must not be read as an id. */
@Module({
  imports: [AuthModule, DomainModule],
  controllers: [PublicBusinessController, BusinessController],
})
export class BusinessModule {}
