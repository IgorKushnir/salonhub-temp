# appointment-editing Specification

## Purpose

Defines how staff open a visit and change its client, employee, procedure, time or comment.

### Story

A client calls and asks for another day, or for a different procedure. Staff open the visit, change what is needed and save. The new time must be free, as for a new visit. Reminders follow the new time.

The price agreed at booking stays when only the time changes. When the procedure or the employee changes, the visit gets the current price and duration of the new choice.

A visit that is completed, cancelled or a no-show can only be read.

Related parts:

- [Appointment creation](../appointments/spec.md)
- [Appointment listing](../appointment-listing/spec.md)
- [Appointment status changes](../appointment-status-changes/spec.md)
- [Reminder scheduling](../../notification/notification-scheduling/spec.md)

### Technical details

- `client, employee, procedure, starts_at, comment`: can change while the visit is `SCHEDULED`.
- `price, currency, duration, buffer, ends_at`: always computed by the system.
- `source, created_by, created_at, business`: never change.

## Requirements

### Requirement: Read a visit
The system SHALL return one visit with its client, employee and procedure to the `OWNER` and `MANAGER`, and to an `EMPLOYEE` only when they perform it.

#### Scenario: Visit of a colleague
- **WHEN** an `EMPLOYEE` requests the visit of a colleague
- **THEN** the response is 404

#### Scenario: Visit of another business
- **WHEN** the visit does not belong to the business in the address
- **THEN** the response is 404

### Requirement: Change a scheduled visit
The system SHALL let those who can read a visit change it while it is `SCHEDULED`. Only the fields that were sent MUST change. The rules for creating a visit apply to every new value.

#### Scenario: Move to a free time
- **WHEN** a visit is moved from 10:00 to 15:00
- **THEN** it is saved with a new end, and 10:00 can be booked again

#### Scenario: Move to a taken time
- **WHEN** the new time overlaps another visit of the employee
- **THEN** the response is 409 with code `OVERLAP_CONFLICT` and the visit keeps its time

#### Scenario: Shift by 15 minutes
- **WHEN** a visit of 60 minutes is moved by 15 minutes
- **THEN** it does not conflict with its own old time

#### Scenario: Finished visit
- **WHEN** a visit that is not `SCHEDULED` is changed
- **THEN** the response is 409 with code `APPOINTMENT_FINISHED`

#### Scenario: Clear the comment
- **WHEN** `comment` is sent as null
- **THEN** the comment is removed

#### Scenario: Employee gives a visit away
- **WHEN** an `EMPLOYEE` assigns their visit to a colleague
- **THEN** the response is 403 and nothing changes

#### Scenario: Two employees swap visits
- **WHEN** two visits at the same time are moved to each other's employee in two simultaneous requests
- **THEN** each request gets a success or a conflict, never a server error

### Requirement: Price of a changed visit
The system SHALL keep the stored price, duration and pause when neither the procedure nor the employee changes, and take the current ones when either does.

#### Scenario: Only the time changes
- **WHEN** the price of the procedure has grown since the booking and the visit is moved to another day
- **THEN** the visit keeps its old price

#### Scenario: Another procedure
- **WHEN** the procedure is changed
- **THEN** the visit gets the current price and duration of the new procedure

#### Scenario: Procedure deleted since the booking
- **WHEN** the procedure was deleted and only the time or the comment changes
- **THEN** the change is accepted

### Requirement: Reminders of a changed visit
The system SHALL plan the reminders again when the time or the client of a visit changes, and MUST NOT send the old ones.

#### Scenario: Moved visit
- **WHEN** a visit with a pending reminder is moved to another day
- **THEN** the old reminder is cancelled and a new one is planned for the new time

#### Scenario: Comment only
- **WHEN** only the comment changes
- **THEN** the reminders stay as they are

### Requirement: Visit dialog
The web app SHALL open a visit from the lists in a dialog with its status, all its data, who created it and when. A scheduled visit MUST be editable there with the fields of the creation form; a finished one MUST be read-only.

#### Scenario: Own time stays available
- **WHEN** the dialog of a scheduled visit is opened
- **THEN** its current time is offered and chosen

#### Scenario: Price will change
- **WHEN** the user chooses another procedure
- **THEN** the new price and duration are shown before saving

#### Scenario: Nothing changed
- **WHEN** no value was changed
- **THEN** the save button is disabled

#### Scenario: Unsaved changes
- **WHEN** the user closes the dialog with unsaved changes
- **THEN** the dialog asks before losing them

#### Scenario: Deleted procedure
- **WHEN** the procedure of the visit was deleted or switched off
- **THEN** its name is still shown as the chosen one

#### Scenario: Failed save
- **WHEN** the request fails
- **THEN** an error is shown and the entered values stay
