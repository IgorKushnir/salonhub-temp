import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DomainModule } from '../domain.module';
import { AdminBusinessController } from './admin-business.controller';
import { AdminSuggestionController } from './admin-suggestion.controller';
import { AdminController } from './admin.controller';
import { AdminGuard } from './admin.guard';
import { InvitedAdminController } from './invited-admin.controller';

@Module({
  imports: [AuthModule, DomainModule],
  controllers: [
    AdminBusinessController,
    AdminController,
    AdminSuggestionController,
    InvitedAdminController,
  ],
  providers: [AdminGuard],
})
export class AdminModule {}
