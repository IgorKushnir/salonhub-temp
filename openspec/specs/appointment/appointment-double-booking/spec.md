# appointment-double-booking Specification

## Purpose

Defines the guarantee that one employee can never be booked twice at the same time.

### Story

Two clients cannot get the same employee at the same time, even if they press "book" in the same second. After an appointment there can be a pause (buffer); the next one may start when the pause ends. A cancelled appointment frees its time.

Related parts:

- [Appointment creation](../appointments/spec.md)
- [Database integrity rules](../../database/integrity-constraints/spec.md)
- [Availability](../../shift/shift-availability/spec.md)

### Technical details

- `Range`: Half-open interval from `starts_at` to `buffer_end_at`.
- `Scope`: Per employee; non-cancelled appointments only.
- `Enforcement`: Database exclusion constraint, so concurrent requests cannot both succeed.
- `Error`: The API answers with a conflict (HTTP 409).

## Requirements

### Requirement: No double booking
The system SHALL guarantee that no two non-cancelled appointments of the same employee overlap between `starts_at` and `buffer_end_at`. The guarantee MUST be enforced by the database itself, not only by application checks.

#### Scenario: Overlap rejected
- **WHEN** an employee has 10:00–11:00 (buffer to 11:10) and another appointment is created at 11:05
- **THEN** the second is rejected as a conflict

#### Scenario: Back-to-back after buffer
- **WHEN** a new appointment starts exactly at 11:10
- **THEN** it is accepted

#### Scenario: Concurrent requests
- **WHEN** two requests for the same slot arrive at the same time
- **THEN** exactly one succeeds and the other receives a conflict

#### Scenario: Cancelled frees the slot
- **WHEN** an appointment is cancelled
- **THEN** its time range can be booked again
