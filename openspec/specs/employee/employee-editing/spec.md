# employee-editing Specification

## Purpose

Defines what each role may change and how employee data is edited.

### Story

Owners and managers manage staff, procedures and schedules. Employees manage only their own schedule and appointments. Only the owner can change their own record or delete the business.

An employee who is away for a while can be switched off. Their data stays, but they lose access to the business and cannot be booked until they are switched on again. Upcoming visits must be moved or cancelled first.

Related parts:

- [Employee creation](../employees/spec.md)
- [Employee deletion](../employee-deletion/spec.md)
- [Employee procedures](../../employee-procedure/employee-procedures/spec.md)
- [Weekly hours](../../shift-template/shift-templates/spec.md)

### Technical details

- `OWNER`: Everything, including role of others and deleting the business; cannot give away the owner role.
- `MANAGER`: Staff, procedures, schedules, clients, appointments; not the record of the owner.
- `EMPLOYEE`: Own schedule and own appointments only.
- `bookable`: Can be turned off to remove the person from online booking; always on for the owner of a `MASTER` business.
- `is_active`: Can be turned off for everyone except the owner and oneself.

## Requirements

### Requirement: Role permissions
The system SHALL let `OWNER` and `MANAGER` manage staff, procedures and schedules, and let `EMPLOYEE` manage only their own schedule and appointments. Only `OWNER` MUST be able to change the owner role.

#### Scenario: Employee edits another schedule
- **WHEN** an `EMPLOYEE` changes a colleague's shift
- **THEN** the request is forbidden

#### Scenario: Manager changes owner
- **WHEN** a `MANAGER` tries to change the owner role
- **THEN** the request is forbidden

### Requirement: Update an employee through the API
The system SHALL let the `OWNER` and `MANAGER` change an employee, their procedures and weekly hours in one request. Only the parts that were sent MUST change. A `MANAGER` MUST NOT change the record of the owner, and an `EMPLOYEE` MAY change only their own weekly hours.

#### Scenario: Partial update
- **WHEN** only `position` is sent
- **THEN** the other fields, procedures and weekly hours keep their values

#### Scenario: Manager edits the owner
- **WHEN** a `MANAGER` changes the phone of the owner
- **THEN** the response is 403 and nothing changes

#### Scenario: Own hours
- **WHEN** an `EMPLOYEE` sends new weekly hours for themselves
- **THEN** they are saved

#### Scenario: Own position
- **WHEN** an `EMPLOYEE` sends a new position for themselves
- **THEN** the response is 403 and nothing changes

#### Scenario: Employee of another business
- **WHEN** the employee does not belong to the business in the address
- **THEN** the response is 404

### Requirement: Protected role and status
The system SHALL refuse to change the role of the owner or to switch the owner off, and to give anyone the role `OWNER`. Nobody MUST be able to change their own role or switch themselves off.

#### Scenario: Owner switched off
- **WHEN** the owner sends `is_active: false` for their own record
- **THEN** the response is 409 with code `OWN_RECORD` and nothing changes

#### Scenario: Manager changes own role
- **WHEN** a `MANAGER` sends another role for themselves
- **THEN** the response is 409 with code `OWN_RECORD` and nothing changes

#### Scenario: New owner
- **WHEN** the role `OWNER` is sent for an employee
- **THEN** validation fails

#### Scenario: Solo master not bookable
- **WHEN** online booking is switched off for the owner of a `MASTER` business
- **THEN** the response is 422 with code `MASTER_MUST_BE_BOOKABLE`

### Requirement: Inactive employee
The system SHALL let the `OWNER` and `MANAGER` switch an employee off and on again. An inactive employee MUST keep their data and history but have no access to the business, get no messages about its visits and not be bookable.

#### Scenario: Access ends
- **WHEN** a manager with an account is switched off and requests the business
- **THEN** the response is 404, also in sessions that are already open

#### Scenario: Upcoming visits
- **WHEN** an employee with a scheduled future visit is switched off
- **THEN** the response is 409 with code `APPOINTMENTS_IN_THE_WAY` and lists these visits

#### Scenario: Pending invite
- **WHEN** an employee with a pending invite is switched off
- **THEN** the invite is `REVOKED`

#### Scenario: Switched on again
- **WHEN** the employee is switched on
- **THEN** their account, role, procedures and weekly hours work as before

### Requirement: Employee edit page
The web app SHALL provide a page with the tabs of the creation page filled with the stored values, and a switch for active or inactive. Fields that the user may not change MUST be shown read-only.

#### Scenario: Save changes
- **WHEN** the user changes the position on one tab and a working day on another and saves
- **THEN** the page confirms it, and both are still shown after a reload

#### Scenario: Own page of an employee
- **WHEN** an `EMPLOYEE` opens their own page
- **THEN** only the weekly hours can be changed

#### Scenario: Visits in the way
- **WHEN** the server answers `APPOINTMENTS_IN_THE_WAY`
- **THEN** the page shows how many visits must be moved or cancelled first and the date of the nearest one

#### Scenario: Failed save
- **WHEN** the request fails
- **THEN** an error is shown and the entered values stay on all tabs
