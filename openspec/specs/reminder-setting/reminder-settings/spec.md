# reminder-settings Specification

## Purpose

Defines how a business configures reminders about upcoming appointments.

### Story

A business chooses how long before an appointment clients get a reminder (for example a day and two hours before), by which channel, and which staff roles get a copy.

Related parts:

- [Reminder scheduling](../../notification/notification-scheduling/spec.md)

### Technical details

- `offsets`: Minutes before the start; positive, unique, at most 10 080 (7 days).
- `channels`: `PUSH`, `SMS`, `EMAIL`.
- `copy_to_roles`: `OWNER`, `MANAGER`, `EMPLOYEE`.

## Requirements

### Requirement: Reminder settings
The system SHALL hold per-business reminder settings: offsets (minutes before the appointment), channels and roles to copy. Offsets MUST be positive, unique and at most 7 days.

#### Scenario: Two reminders
- **WHEN** offsets are `[1440, 120]` and channel is `PUSH`
- **THEN** a push reminder is planned 24 hours and 2 hours before

#### Scenario: Invalid offset
- **WHEN** an offset is 0 or negative
- **THEN** validation fails
