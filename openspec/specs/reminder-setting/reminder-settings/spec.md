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
The system SHALL hold per-business reminder settings: up to three offsets (minutes before the appointment), channels and roles to copy. Each offset MUST be positive, unique and at most 7 days. The visit reminders page offers only the `SMS` and `EMAIL` channels, and a channel is on only when the platform has a provider for it. An empty offset list means no reminders.

#### Scenario: Two reminders
- **WHEN** offsets are `[1440, 120]` and channel is `SMS`
- **THEN** an SMS reminder is planned 24 hours and 2 hours before

#### Scenario: Four offsets
- **WHEN** four offsets are sent
- **THEN** validation fails

#### Scenario: Invalid offset
- **WHEN** an offset is 0 or negative
- **THEN** validation fails

#### Scenario: Channel without provider
- **WHEN** channel `EMAIL` is set and no email provider is configured
- **THEN** validation fails

#### Scenario: Switched off
- **WHEN** offsets are empty
- **THEN** no reminder is planned
