# Spec Delta

## Purpose

Defines appointments between a client and an employee for a procedure, and guarantees an employee can never be double-booked.

## ADDED Requirements

### Requirement: Appointment contract
The system SHALL define an appointment with business, employee, client, procedure, `starts_at`, `ends_at`, `buffer_end_at`, price, status (`SCHEDULED`, `COMPLETED`, `CANCELLED`, `NO_SHOW`), source (`ONLINE`, `MANUAL`), comment and creator. All times MUST be timezone-aware instants, and `starts_at < ends_at <= buffer_end_at`.

#### Scenario: Valid appointment
- **WHEN** it starts 10:00, ends 11:00 and buffer ends 11:10
- **THEN** it passes validation

#### Scenario: Inverted times
- **WHEN** `ends_at` is before `starts_at`
- **THEN** validation fails

### Requirement: No double booking
The system SHALL guarantee that no two non-cancelled appointments of the same employee overlap between `starts_at` and `buffer_end_at`. The guarantee MUST be enforced by the database itself (an exclusion constraint on employee and time range), not only by application checks, so concurrent requests cannot both succeed.

#### Scenario: Overlap rejected
- **WHEN** an employee has 10:00–11:00 (buffer to 11:10) and another appointment is created at 11:05
- **THEN** the second is rejected as a conflict

#### Scenario: Back-to-back after buffer
- **WHEN** a new appointment starts exactly at 11:10
- **THEN** it is accepted

#### Scenario: Concurrent requests
- **WHEN** two requests for the same slot arrive at the same time
- **THEN** exactly one succeeds and the other receives a conflict

#### Scenario: Cancelled frees the slot
- **WHEN** an appointment is cancelled
- **THEN** its time range can be booked again

### Requirement: Snapshot of price and duration
The system SHALL copy price, currency, duration and buffer onto the appointment at booking time. Later changes to the procedure or employee overrides MUST NOT alter existing appointments.

#### Scenario: Price changes later
- **WHEN** a procedure price changes after booking
- **THEN** the existing appointment keeps its original price

### Requirement: Status transitions
The system SHALL allow `SCHEDULED→COMPLETED`, `SCHEDULED→CANCELLED` and `SCHEDULED→NO_SHOW` only. Final statuses MUST NOT change, `COMPLETED` and `NO_SHOW` MUST NOT be set before `starts_at`.

#### Scenario: Complete before start
- **WHEN** an appointment starting tomorrow is marked `COMPLETED`
- **THEN** it is rejected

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
