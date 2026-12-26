import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DomainModule } from '../domain.module';
import { ClientController } from './client.controller';

@Module({
  imports: [AuthModule, DomainModule],
  controllers: [ClientController],
})
export class ClientModule {}
