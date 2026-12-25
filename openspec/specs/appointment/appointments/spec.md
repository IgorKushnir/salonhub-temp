# appointments Specification

## Purpose

Defines how appointments are created, online by clients or manually by staff.

### Story

A client picks a procedure, an employee and a time, and the appointment is created. Staff can also add appointments by hand for walk-ins and phone calls, even at short notice.

The appointment remembers the price, currency and duration at booking time, so later changes do not rewrite history.

Related parts:

- [No double booking](../appointment-double-booking/spec.md)
- [Appointment status changes](../appointment-status-changes/spec.md)
- [Availability](../../shift/shift-availability/spec.md)
- [Client records](../../client/clients/spec.md)
- [Reminder scheduling](../../notification/notification-scheduling/spec.md)

### Technical details

- `business_id, employee_id, client_id, procedure_id`: The parties.
- `starts_at / ends_at`: Instants (ISO 8601 UTC).
- `buffer_end_at`: `ends_at` plus the procedure buffer; the employee is busy until then.
- `price, currency, duration, buffer`: Snapshot copied at booking.
- `status`: `SCHEDULED`, `COMPLETED`, `CANCELLED` or `NO_SHOW`.
- `source`: `ONLINE` or `MANUAL`.
- `comment`: Optional note.
- `created_by`: User who created it.

## Requirements

### Requirement: Appointment contract
The system SHALL define an appointment with business, employee, client, procedure, `starts_at`, `ends_at`, `buffer_end_at`, price, status, source, comment and creator. All times MUST be timezone-aware instants, and `starts_at < ends_at <= buffer_end_at`.

#### Scenario: Valid appointment
- **WHEN** it starts 10:00, ends 11:00 and buffer ends 11:10
- **THEN** it passes validation

#### Scenario: Inverted times
- **WHEN** `ends_at` is before `starts_at`
- **THEN** validation fails

### Requirement: Snapshot of price and duration
The system SHALL copy price, currency, duration and buffer onto the appointment at booking time. Later changes to the procedure or employee overrides MUST NOT alter existing appointments.

#### Scenario: Price changes later
- **WHEN** a procedure price changes after booking
- **THEN** the existing appointment keeps its original price

### Requirement: Online booking rules
The system SHALL accept an `ONLINE` appointment only inside the booking lead and horizon, inside the employee's availability, for a bookable employee who performs an online-bookable active procedure.

#### Scenario: Employee does not perform procedure
- **WHEN** a client books a procedure the employee is not assigned to
- **THEN** the booking is rejected

### Requirement: Manual booking
The system SHALL let staff create `MANUAL` appointments, which MAY ignore lead time and horizon but MUST still respect the no-double-booking guarantee.

#### Scenario: Manual inside lead time
- **WHEN** staff book a slot starting in 10 minutes
- **THEN** it is accepted if free
