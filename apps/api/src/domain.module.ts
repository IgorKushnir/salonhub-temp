import { Module } from '@nestjs/common';
import { AdminBusinessService } from './admin/admin-business.service';
import { AdminInviteService } from './admin/admin-invite.service';
import { AdminSuggestionService } from './admin/admin-suggestion.service';
import { AdminService } from './admin/admin.service';
import { AppointmentService } from './appointment/appointment.service';
import { BusinessAccessService } from './business/business-access.service';
import { BusinessService } from './business/business.service';
import { PublicBusinessService } from './business/public-business.service';
import { CatalogSuggestionService } from './catalog-suggestion/catalog-suggestion.service';
import { ClientService } from './client/client.service';
import { DatabaseModule } from './database/database.module';
import { EmployeeService } from './employee/employee.service';
import { InviteService } from './employee/invite.service';
import { FavoriteService } from './favorite/favorite.service';
import { MediaService } from './media/media.service';
import { NotificationService } from './notification/notification.service';
import { ProcedureService } from './procedure/procedure.service';
import { ReviewService } from './review/review.service';
import { ScheduleService } from './schedule/schedule.service';

const services = [
  AdminBusinessService,
  AdminInviteService,
  AdminService,
  AdminSuggestionService,
  AppointmentService,
  BusinessAccessService,
  BusinessService,
  CatalogSuggestionService,
  ClientService,
  EmployeeService,
  FavoriteService,
  InviteService,
  MediaService,
  NotificationService,
  ProcedureService,
  PublicBusinessService,
  ReviewService,
  ScheduleService,
];

/** Persistence rules of the domain. Feature modules with endpoints build on these services. */
@Module({ imports: [DatabaseModule], providers: services, exports: services })
export class DomainModule {}
