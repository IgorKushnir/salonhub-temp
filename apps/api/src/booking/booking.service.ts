import { Injectable } from '@nestjs/common';
import {
  type BookingOptions,
  BookingOptionsSchema,
  type ClientAppointment,
  effectiveProcedure,
  type FreeDay,
  type FreeTimesQuery,
} from '@salonhub/shared';
import { DataSource } from 'typeorm';
import { AppointmentService } from '../appointment/appointment.service';
import { BusinessLocationRepository } from '../business/business-location.repository';
import { BusinessRepository } from '../business/business.repository';
import { PublicBusinessService } from '../business/public-business.service';
import { notFound, unavailable } from '../common/errors';
import { EmployeeProcedureRepository } from '../employee/employee-procedure.repository';
import { MediaRepository } from '../media/media.repository';
import { OtpService } from '../otp/otp.service';
import { ProcedureRepository } from '../procedure/procedure.repository';
import { AvailabilityService } from '../schedule/availability.service';
import type { CreateGuestAppointmentDto, RequestBookingCodeDto } from './dto/booking.dto';

/** What the public booking page needs. The answers never depend on who asks. */
@Injectable()
export class BookingService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly businesses: PublicBusinessService,
    private readonly availability: AvailabilityService,
    private readonly appointments: AppointmentService,
    private readonly otp: OtpService,
    private readonly businessRepository: BusinessRepository,
    private readonly businessLocationRepository: BusinessLocationRepository,
    private readonly procedureRepository: ProcedureRepository,
    private readonly employeeProcedureRepository: EmployeeProcedureRepository,
    private readonly mediaRepository: MediaRepository,
  ) {}

  /** Also by an earlier address of the business; the answer has the current one. */
  public async options(slug: string, procedure_id: string): Promise<BookingOptions> {
    const { business, procedure, performers } = await this.bookable(slug, procedure_id);
    const { manager } = this.dataSource;
    const [location, media] = await Promise.all([
      this.businessLocationRepository.findWithPlace(manager, business.id),
      this.mediaRepository.findForBookingPage(
        manager,
        business.id,
        performers.map(({ employee_id }) => employee_id),
      ),
    ]);
    if (!location) throw notFound('Business');
    const imageOf = (owner_id: string) => media.find((image) => image.owner_id === owner_id);
    return BookingOptionsSchema.parse({
      business: { ...business, location, logo: imageOf(business.id) ?? null },
      procedure,
      employees: performers.map(({ employee, ...override }) => {
        const { price, duration_min } = effectiveProcedure(procedure, override);
        return {
          ...employee,
          avatar: imageOf(employee!.id) ?? null,
          price,
          // An own price makes a free procedure paid, as it does when it is booked.
          price_type:
            price === null
              ? 'FREE'
              : procedure.price_type === 'FREE'
                ? 'FIXED'
                : procedure.price_type,
          duration_min,
        };
      }),
      booking_max_horizon_days: business.booking_max_horizon_days,
      guest_booking: this.otp.enabled,
    });
  }

  public async freeTimes(
    slug: string,
    procedure_id: string,
    { employee_id, from, to }: FreeTimesQuery,
    now = new Date(),
  ): Promise<FreeDay[]> {
    const { business, procedure, performers } = await this.bookable(slug, procedure_id);
    const performer = performers.find((assignment) => assignment.employee_id === employee_id);
    if (!performer) throw notFound('Employee');
    return this.availability.freeTimes(this.dataSource.manager, {
      business,
      employee_id,
      procedure: effectiveProcedure(procedure, performer),
      from,
      to,
      now,
    });
  }

  public async requestCode({ phone, locale }: RequestBookingCodeDto): Promise<void> {
    this.assertGuests();
    await this.otp.request(phone, 'BOOKING', locale);
  }

  public bookAsGuest({
    first_name,
    last_name,
    phone,
    code,
    ...visit
  }: CreateGuestAppointmentDto): Promise<ClientAppointment> {
    this.assertGuests();
    return this.appointments.bookOnline(visit, {
      guest: { first_name, last_name, phone, code },
    });
  }

  private assertGuests(): void {
    if (!this.otp.enabled) {
      throw unavailable('GUEST_BOOKING_UNAVAILABLE', 'Codes cannot be sent');
    }
  }

  /** The business, the procedure and who performs it, or 404 when it cannot be booked online. */
  private async bookable(slug: string, procedure_id: string) {
    const { manager } = this.dataSource;
    const business_id = await this.businesses.idOf(slug);
    const [business, procedure, performers] = await Promise.all([
      this.businessRepository.findPublished(manager, business_id),
      this.procedureRepository.findOnline(manager, business_id, procedure_id),
      this.employeeProcedureRepository.findBookable(manager, procedure_id),
    ]);
    if (!business) throw notFound('Business');
    if (!procedure || !performers.length) throw notFound('Procedure');
    return { business, procedure, performers };
  }
}
