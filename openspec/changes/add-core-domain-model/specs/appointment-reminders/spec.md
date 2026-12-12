# Spec Delta

## Purpose

Defines how a business configures reminders for upcoming appointments and how every outgoing notification is recorded for delivery and audit.

## ADDED Requirements

### Requirement: Reminder settings
The system SHALL hold per-business reminder settings: offsets (minutes before the appointment), channels (`PUSH`, `SMS`, `EMAIL`) and roles to copy (`OWNER`, `MANAGER`, `EMPLOYEE`). Offsets MUST be positive, unique and at most 7 days.

#### Scenario: Two reminders
- **WHEN** offsets are `[1440, 120]` and channel is `PUSH`
- **THEN** a push reminder is planned 24 hours and 2 hours before

#### Scenario: Invalid offset
- **WHEN** an offset is 0 or negative
- **THEN** validation fails

### Requirement: Scheduling reminders
The system SHALL create a notification per offset and channel when an appointment is scheduled, skip offsets already in the past, and cancel pending notifications when the appointment is cancelled or rescheduled.

#### Scenario: Cancelled appointment
- **WHEN** an appointment is cancelled
- **THEN** its pending notifications are cancelled

#### Scenario: Offset already passed
- **WHEN** a booking starts in 1 hour and offsets are `[1440, 120]`
- **THEN** no reminder is created

### Requirement: Notification outbox
The system SHALL record every notification with recipient, channel, template, payload, status (`PENDING`, `SENT`, `FAILED`, `CANCELLED`), planned time, sent time and an error. A notification MUST be sent at most once, and failures MUST be retried a bounded number of times.

#### Scenario: Successful send
- **WHEN** a pending notification is delivered
- **THEN** status becomes `SENT` with a sent time

#### Scenario: Repeated failure
- **WHEN** delivery keeps failing past the retry limit
- **THEN** status becomes `FAILED` with the last error

### Requirement: Recipient locale
The system SHALL render a notification in the recipient's locale and fall back to `en`.

#### Scenario: Ukrainian user
- **WHEN** the recipient locale is `ua`
- **THEN** the message text is Ukrainian

### Requirement: Staff copies
The system SHALL also notify staff of the configured roles about new and cancelled appointments of their business.

#### Scenario: Manager copy
- **WHEN** `copy_to_roles` includes `MANAGER` and a client cancels
- **THEN** each manager receives a notification
