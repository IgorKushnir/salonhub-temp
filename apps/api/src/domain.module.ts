import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AdminBusinessService } from './admin/admin-business.service';
import { AdminInviteService } from './admin/admin-invite.service';
import { AdminSuggestionService } from './admin/admin-suggestion.service';
import { AdminService } from './admin/admin.service';
import { AppointmentService } from './appointment/appointment.service';
import { BookingService } from './booking/booking.service';
import { BusinessAccessService } from './business/business-access.service';
import { BusinessService } from './business/business.service';
import { PublicBusinessService } from './business/public-business.service';
import { CatalogSuggestionService } from './catalog-suggestion/catalog-suggestion.service';
import { ClientService } from './client/client.service';
import { EmployeeService } from './employee/employee.service';
import { InviteService } from './employee/invite.service';
import { FavoriteService } from './favorite/favorite.service';
import { createImageStorage, ImageStorage } from './media/image-storage';
import { MediaUploadService } from './media/media-upload.service';
import { MediaService } from './media/media.service';
import { NotificationService } from './notification/notification.service';
import { OtpService } from './otp/otp.service';
import { ProcedureService } from './procedure/procedure.service';
import { RepositoriesModule } from './repositories.module';
import { ReviewService } from './review/review.service';
import { AvailabilityService } from './schedule/availability.service';
import { ScheduleService } from './schedule/schedule.service';
import { createSmsSender, SmsSender } from './sms/sms-sender';
import { VisitService } from './visit/visit.service';

const services = [
  AdminBusinessService,
  AdminInviteService,
  AdminService,
  AdminSuggestionService,
  AppointmentService,
  AvailabilityService,
  BookingService,
  BusinessAccessService,
  BusinessService,
  CatalogSuggestionService,
  ClientService,
  EmployeeService,
  FavoriteService,
  InviteService,
  MediaService,
  MediaUploadService,
  NotificationService,
  OtpService,
  ProcedureService,
  PublicBusinessService,
  ReviewService,
  ScheduleService,
  VisitService,
];

/** Rules of the domain. Feature modules with endpoints build on these services. */
@Module({
  imports: [RepositoriesModule],
  providers: [
    ...services,
    {
      provide: SmsSender,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        createSmsSender(config.get('SMS_SENDER'), config.get('NODE_ENV')),
    },
    {
      provide: ImageStorage,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        createImageStorage({
          endpoint: config.get('R2_ENDPOINT'),
          bucket: config.get('R2_BUCKET'),
          access_key_id: config.get('R2_ACCESS_KEY_ID'),
          secret_access_key: config.get('R2_SECRET_ACCESS_KEY'),
        }),
    },
  ],
  exports: [...services, SmsSender, RepositoriesModule],
})
export class DomainModule {}
