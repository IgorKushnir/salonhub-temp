# appointment-status-changes Specification

## Purpose

Defines how an appointment is completed, cancelled or marked as a no-show.

### Story

An appointment starts as scheduled. After the visit, staff mark it completed, or no-show if the client did not come. Either side may cancel before it starts. Final statuses never change.

Related parts:

- [Appointment creation](../appointments/spec.md)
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
