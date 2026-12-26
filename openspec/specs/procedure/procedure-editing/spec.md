# procedure-editing Specification

## Purpose

Defines how a business changes a procedure and how that affects existing bookings.

### Story

Prices and durations change. An owner or manager edits a procedure; existing appointments keep what they were booked with.

A procedure can be switched off for a while instead of being deleted. Clients can no longer book it online, upcoming visits stay, and it can be switched on again with the same settings.

Related parts:

- [Procedure creation](../procedures/spec.md)
- [Procedure deletion](../procedure-deletion/spec.md)
- [Employee procedures](../../employee-procedure/employee-procedures/spec.md)
- [Appointment creation](../../appointment/appointments/spec.md)

### Technical details

- `name, group_id, duration_min, buffer_after_min, price, price_type, online_booking`: Editable with the same rules as creation.
- `employee_ids`: The whole set of performers; replaces the previous one.
- `status`: `ACTIVE`↔`INACTIVE`, at any time.
- `business_id`: Immutable.

## Requirements

### Requirement: Rules for edits
The system SHALL apply the creation rules to edits, and an edit MUST NOT change existing appointments.

#### Scenario: Price changes later
- **WHEN** a procedure price changes after a booking
- **THEN** the existing appointment keeps its original price

#### Scenario: Current group became inactive
- **WHEN** other fields are saved while the group the procedure already has is inactive
- **THEN** the edit is accepted

### Requirement: Update a procedure through the API
The system SHALL let the `OWNER` and `MANAGER` change any field of a procedure except its business. Only the fields that were sent MUST change.

#### Scenario: Partial update
- **WHEN** only `name` is sent
- **THEN** the other fields and the performers keep their values

#### Scenario: Employee role
- **WHEN** an `EMPLOYEE` edits a procedure
- **THEN** the response is 403 and nothing changes

#### Scenario: Procedure of another business
- **WHEN** the procedure does not belong to the business in the address
- **THEN** the response is 404

### Requirement: Switch a procedure off and on
The system SHALL let the `OWNER` and `MANAGER` switch a procedure between `ACTIVE` and `INACTIVE` at any time. Existing appointments MUST stay.

#### Scenario: Switched off
- **WHEN** a procedure with an upcoming appointment is switched off
- **THEN** clients can no longer book it online and the appointment stays scheduled

#### Scenario: Switched on again
- **WHEN** an inactive procedure is switched on
- **THEN** it has the same performers and price as before

### Requirement: Procedure edit page
The web app SHALL provide a page with the fields of the creation page filled with the stored values, and a switch for active or inactive.

#### Scenario: Save changes
- **WHEN** the user changes the duration and saves
- **THEN** the page confirms it, and the new duration is still shown after a reload

#### Scenario: Unusual duration
- **WHEN** the stored duration is not among the offered values, for example 47 minutes
- **THEN** it is still shown and kept

#### Scenario: Inactive performer
- **WHEN** an inactive employee performs the procedure
- **THEN** they are listed with a mark and stay chosen until the user removes them

#### Scenario: Failed save
- **WHEN** the request fails
- **THEN** an error is shown and the entered values stay in the form
