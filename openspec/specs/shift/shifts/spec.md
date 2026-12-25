# shifts Specification

## Purpose

Defines the concrete working periods of an employee on specific dates.

### Story

A manager (or the employee) records when someone works on a given day. Shifts decide when the person can be booked.

Related parts:

- [Weekly shift templates](../../shift-template/shift-templates/spec.md)
- [Time off](../../time-off/time-off-entries/spec.md)
- [Availability](../shift-availability/spec.md)

### Technical details

- `employee_id`: The employee.
- `date`: `YYYY-MM-DD`, local to the business.
- `start / end`: `HH:mm`; end later than start.

## Requirements

### Requirement: Shifts
The system SHALL define an employee shift with date, start time and end time, local to the business. End MUST be later than start, and shifts of one employee on the same date MUST NOT overlap.

#### Scenario: Overlapping shifts
- **WHEN** an employee has 09:00–13:00 and another shift 12:00–18:00 on the same date
- **THEN** the second is rejected

#### Scenario: End before start
- **WHEN** a shift is 18:00–09:00
- **THEN** validation fails

### Requirement: Existing appointments on conflict
The system SHALL refuse to shorten or remove a shift over a scheduled appointment unless it is first rescheduled or cancelled, and MUST list the conflicting appointments.

#### Scenario: Conflict listed
- **WHEN** a shift is shortened over a scheduled appointment
- **THEN** the request fails and returns that appointment
