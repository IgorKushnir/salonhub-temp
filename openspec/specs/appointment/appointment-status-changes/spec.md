# appointment-status-changes Specification

## Purpose

Defines how an appointment is completed, cancelled or marked as a no-show.

### Story

An appointment starts as scheduled. After the visit, staff mark it completed, or no-show if the client did not come. Either side may cancel before it starts. Final statuses never change.

Staff do it from the menu of a visit in a list or in the opened visit. Owners and managers can finish any visit, employees only their own. A cancelled visit stays in the lists, and its time is free again.

Related parts:

- [Appointment creation](../appointments/spec.md)
- [Appointment listing](../appointment-listing/spec.md)
- [Appointment editing](../appointment-editing/spec.md)
- [Review creation](../../review/reviews/spec.md)
- [Reminder scheduling](../../notification/notification-scheduling/spec.md)

### Technical details

- `SCHEDULED→COMPLETED`: Only after `starts_at`.
- `SCHEDULED→NO_SHOW`: Only after `starts_at`.
- `SCHEDULED→CANCELLED`: Any time before completion.
- `Final`: `COMPLETED`, `NO_SHOW`, `CANCELLED` cannot change.

## Requirements

### Requirement: Status transitions
The system SHALL allow `SCHEDULED→COMPLETED`, `SCHEDULED→CANCELLED` and `SCHEDULED→NO_SHOW` only. Final statuses MUST NOT change, and `COMPLETED` and `NO_SHOW` MUST NOT be set before `starts_at`.

#### Scenario: Complete before start
- **WHEN** an appointment starting tomorrow is marked `COMPLETED`
- **THEN** it is rejected

#### Scenario: Change a final status
- **WHEN** a `CANCELLED` appointment is marked `COMPLETED`
- **THEN** it is rejected

### Requirement: Change the status through the API
The system SHALL let the `OWNER` and `MANAGER` complete, cancel or mark as a no-show any visit of the business, and an `EMPLOYEE` only their own. A change that is not allowed MUST be refused with code `ILLEGAL_STATUS_TRANSITION`.

#### Scenario: Complete a visit
- **WHEN** a visit that started an hour ago is marked `COMPLETED`
- **THEN** it is saved, and the price of the visit does not change

#### Scenario: Too early
- **WHEN** a visit that starts tomorrow is marked `NO_SHOW`
- **THEN** the response is 409 with code `ILLEGAL_STATUS_TRANSITION`

#### Scenario: Visit of a colleague
- **WHEN** an `EMPLOYEE` cancels the visit of a colleague
- **THEN** the response is 404 and nothing changes

#### Scenario: Two people at once
- **WHEN** one person completes and another cancels the same visit at the same time
- **THEN** one succeeds and the other gets 409

### Requirement: Cancelled visits stay
The system SHALL keep cancelled visits in the list and history, and MUST NOT offer a way to delete a visit. Cancelling MUST free the time and stop pending reminders.

#### Scenario: Cancelled by staff
- **WHEN** a manager cancels a visit for tomorrow
- **THEN** its time can be booked again, its reminders are not sent, and it is listed as cancelled

### Requirement: Status actions on the pages
The web app SHALL offer, for a scheduled visit, completing and no-show once it has started, and cancelling at any time. Cancelling MUST ask for confirmation, name the client and time, and warn that the client is not told automatically.

#### Scenario: Upcoming visit
- **WHEN** the user opens the actions of a visit for tomorrow
- **THEN** changing and cancelling are offered, without completing and no-show

#### Scenario: Started visit
- **WHEN** the visit has started
- **THEN** completing and no-show are offered too

#### Scenario: Finished visit
- **WHEN** the visit is completed, cancelled or a no-show
- **THEN** no status action is offered

#### Scenario: Keep the visit
- **WHEN** the user closes the confirmation without confirming
- **THEN** no request is sent

#### Scenario: Changed by someone else
- **WHEN** the server answers `ILLEGAL_STATUS_TRANSITION`
- **THEN** the page says that the visit was already changed and shows its current status
