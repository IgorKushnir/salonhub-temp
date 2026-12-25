# procedure-editing Specification

## Purpose

Defines how a business changes a procedure and how that affects existing bookings.

### Story

Prices and durations change. The business edits a procedure; existing appointments keep what they were booked with. A procedure can be switched off temporarily instead of being deleted.

Related parts:

- [Procedure creation](../procedures/spec.md)
- [Appointment creation](../../appointment/appointments/spec.md)

### Technical details

- `duration_min, buffer_after_min, price, price_type, online_booking, custom_name, group_id`: Editable with the same rules as creation.
- `status`: `ACTIVE`↔`INACTIVE` by the business; `PENDING`→`ACTIVE` by an admin only.
- `business_id, template_id`: Immutable.

## Requirements

### Requirement: Edit procedure
The system SHALL apply the creation rules to edits, and an edit MUST NOT change existing appointments.

#### Scenario: Price changes later
- **WHEN** a procedure price changes after a booking
- **THEN** the existing appointment keeps its original price

#### Scenario: Business approves itself
- **WHEN** a business sets a `PENDING` procedure to `ACTIVE`
- **THEN** the request is forbidden
