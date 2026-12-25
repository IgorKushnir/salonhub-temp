# shift-availability Specification

## Purpose

Defines how free time slots are derived from hours, shifts, time off and appointments.

### Story

When a client looks for a slot, the system offers only times when the business is open, the employee is on shift, not on leave, and not already busy (including the pause after the previous appointment).

Related parts:

- [Business working hours](../../working-hour/working-hours/spec.md)
- [Employee shifts](../shifts/spec.md)
- [Time off](../../time-off/time-off-entries/spec.md)
- [No double booking](../../appointment/appointment-double-booking/spec.md)

### Technical details

- `Inputs`: Business working hours, employee shifts, time off, existing appointments, procedure duration, booking lead and horizon.
- `Output`: List of start times for an employee on a date.

## Requirements

### Requirement: Availability inside business hours
The system SHALL treat availability as the intersection of shift time and business working hours, minus time off and existing appointments (including buffers).

#### Scenario: Shift outside opening hours
- **WHEN** a shift runs 08:00–10:00 and the business opens at 09:00
- **THEN** slots before 09:00 are not offered
