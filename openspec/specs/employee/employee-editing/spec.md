# employee-editing Specification

## Purpose

Defines what each role may change and how employee data is edited.

### Story

Owners and managers manage staff, procedures and schedules. Employees manage only their own schedule and appointments. Only the owner can change the owner role or delete the business.

Related parts:

- [Employee creation](../employees/spec.md)

### Technical details

- `OWNER`: Everything, including role of others and deleting the business.
- `MANAGER`: Staff, procedures, schedules, clients, appointments; not the owner role.
- `EMPLOYEE`: Own schedule and own appointments only.
- `bookable`: Can be turned off to remove the person from online booking.

## Requirements

### Requirement: Role permissions
The system SHALL let `OWNER` and `MANAGER` manage staff, procedures and schedules, and let `EMPLOYEE` manage only their own schedule and appointments. Only `OWNER` MUST be able to change the owner role.

#### Scenario: Employee edits another schedule
- **WHEN** an `EMPLOYEE` changes a colleague's shift
- **THEN** the request is forbidden

#### Scenario: Manager changes owner
- **WHEN** a `MANAGER` tries to change the owner role
- **THEN** the request is forbidden
