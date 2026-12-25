# time-off-entries Specification

## Purpose

Defines periods when an employee is unavailable, such as vacation or sick leave.

### Story

A manager records vacations and sick days. During that time the person cannot be booked.

Related parts:

- [Employee shifts](../../shift/shifts/spec.md)
- [Availability](../../shift/shift-availability/spec.md)

### Technical details

- `employee_id`: The employee.
- `starts_at / ends_at`: ISO 8601 date-times; end later than start.
- `type`: `VACATION`, `SICK` or `OTHER`.
- `note`: Optional text.

## Requirements

### Requirement: Time off
The system SHALL record time off as a date-time range with a type and optional note, and time off MUST remove availability for that range.

#### Scenario: Vacation blocks booking
- **WHEN** an employee has vacation covering Tuesday
- **THEN** no online slots exist for that employee on Tuesday

### Requirement: Time off over appointments
The system SHALL refuse to add time off over a scheduled appointment unless it is rescheduled or cancelled first, and MUST list the conflicts.

#### Scenario: Conflict listed
- **WHEN** time off is added over a scheduled appointment
- **THEN** the request fails and returns that appointment
