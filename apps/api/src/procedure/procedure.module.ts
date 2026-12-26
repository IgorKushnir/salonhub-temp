import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DomainModule } from '../domain.module';
import { ProcedureController } from './procedure.controller';

@Module({
  imports: [AuthModule, DomainModule],
  controllers: [ProcedureController],
})
export class ProcedureModule {}
