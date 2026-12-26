import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DomainModule } from '../domain.module';
import { BusinessController } from './business.controller';

@Module({ imports: [AuthModule, DomainModule], controllers: [BusinessController] })
export class BusinessModule {}
