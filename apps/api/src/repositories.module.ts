import { Module } from '@nestjs/common';
import { AdminInviteRepository } from './admin/admin-invite.repository';
import { AppointmentRepository } from './appointment/appointment.repository';
import { AuthIdentityRepository } from './auth/auth-identity.repository';
import { BusinessLocationRepository } from './business/business-location.repository';
import { BusinessSearchRepository } from './business/business-search.repository';
import { BusinessWorkingHourRepository } from './business/business-working-hour.repository';
import { BusinessRepository } from './business/business.repository';
import { ModerationEventRepository } from './business/moderation-event.repository';
import { CatalogSuggestionRepository } from './catalog-suggestion/catalog-suggestion.repository';
import { CatalogRepository } from './catalog/catalog.repository';
import { CityRepository } from './city/city.repository';
import { ClientRepository } from './client/client.repository';
import { DatabaseModule } from './database/database.module';
import { DiscountRepository } from './discount/discount.repository';
import { EmployeeInviteRepository } from './employee/employee-invite.repository';
import { EmployeeProcedureRepository } from './employee/employee-procedure.repository';
import { EmployeeRepository } from './employee/employee.repository';
import { FavoriteRepository } from './favorite/favorite.repository';
import { MediaRepository } from './media/media.repository';
import { NotificationRepository } from './notification/notification.repository';
import { OtpRepository } from './otp/otp.repository';
import { ProcedureRepository } from './procedure/procedure.repository';
import { ReminderSettingsRepository } from './reminder/reminder-settings.repository';
import { ReviewRepository } from './review/review.repository';
import { ScheduleRepository } from './schedule/schedule.repository';
import { SessionRepository } from './session/session.repository';
import { UserRepository } from './user/user.repository';

const repositories = [
  AdminInviteRepository,
  AppointmentRepository,
  AuthIdentityRepository,
  BusinessLocationRepository,
  BusinessRepository,
  BusinessSearchRepository,
  BusinessWorkingHourRepository,
  CatalogRepository,
  CatalogSuggestionRepository,
  CityRepository,
  ClientRepository,
  DiscountRepository,
  EmployeeInviteRepository,
  EmployeeProcedureRepository,
  EmployeeRepository,
  FavoriteRepository,
  MediaRepository,
  ModerationEventRepository,
  NotificationRepository,
  OtpRepository,
  ProcedureRepository,
  ReminderSettingsRepository,
  ReviewRepository,
  ScheduleRepository,
  SessionRepository,
  UserRepository,
];

/** All database queries. Several features read the same tables, so the repositories are shared. */
@Module({
  imports: [DatabaseModule],
  providers: repositories,
  exports: repositories,
})
export class RepositoriesModule {}
