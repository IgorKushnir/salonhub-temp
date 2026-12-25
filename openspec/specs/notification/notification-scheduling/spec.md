# notification-scheduling Specification

## Purpose

Defines when notifications are planned, cancelled and copied to staff.

### Story

When an appointment is booked, reminders are planned according to the business settings. If it is cancelled or moved, planned reminders are cancelled and recreated. Staff roles chosen by the business also hear about new and cancelled appointments.

Related parts:

- [Reminder settings](../../reminder-setting/reminder-settings/spec.md)
- [Notification log](../notifications/spec.md)
- [Appointment status changes](../../appointment/appointment-status-changes/spec.md)

### Technical details

- `One notification`: Per offset, channel and recipient.
- `Past offsets`: Skipped.
- `Recipient locale`: The recipient's language, `en` as fallback.

## Requirements

### Requirement: Scheduling reminders
The system SHALL create a notification per offset and channel when an appointment is scheduled, skip offsets already in the past, and cancel pending notifications when the appointment is cancelled or rescheduled.

#### Scenario: Cancelled appointment
- **WHEN** an appointment is cancelled
- **THEN** its pending notifications are cancelled

#### Scenario: Offset already passed
- **WHEN** a booking starts in 1 hour and offsets are `[1440, 120]`
- **THEN** no reminder is created

### Requirement: Staff copies
The system SHALL also notify staff of the configured roles about new and cancelled appointments of their business.

#### Scenario: Manager copy
- **WHEN** `copy_to_roles` includes `MANAGER` and a client cancels
- **THEN** each manager receives a notification
