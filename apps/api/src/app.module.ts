import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AdminModule } from './admin/admin.module';
import { AppointmentModule } from './appointment/appointment.module';
import { AuthModule } from './auth/auth.module';
import { BookingModule } from './booking/booking.module';
import { BusinessModule } from './business/business.module';
import { CatalogSuggestionModule } from './catalog-suggestion/catalog-suggestion.module';
import { CatalogModule } from './catalog/catalog.module';
import { CityModule } from './city/city.module';
import { ClientModule } from './client/client.module';
import { DomainModule } from './domain.module';
import { EmployeeModule } from './employee/employee.module';
import { FavoriteModule } from './favorite/favorite.module';
import { HealthController } from './health.controller';
import { DiscountModule } from './discount/discount.module';
import { MediaModule } from './media/media.module';
import { ReminderModule } from './reminder/reminder.module';
import { ProcedureModule } from './procedure/procedure.module';
import { ReviewModule } from './review/review.module';
import { StatisticsModule } from './statistics/statistics.module';
import { UserModule } from './user/user.module';
import { VisitModule } from './visit/visit.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../../.env'] }),
    DomainModule,
    AdminModule,
    AppointmentModule,
    AuthModule,
    BookingModule,
    BusinessModule,
    CatalogModule,
    CatalogSuggestionModule,
    CityModule,
    ClientModule,
    EmployeeModule,
    FavoriteModule,
    MediaModule,
    ProcedureModule,
    DiscountModule,
    ReminderModule,
    ReviewModule,
    StatisticsModule,
    UserModule,
    VisitModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
