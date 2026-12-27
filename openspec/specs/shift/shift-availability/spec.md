# shift-availability Specification

## Purpose

Defines how free time slots are derived from working hours, time off and appointments, and how clients see them.

### Story

When a client looks for a slot, the system offers only times when the business is open, the employee works, is not on leave, and not already busy (including the pause after the previous appointment). Until shifts can be managed, the weekly hours of the employee say when they work.

Anyone can see the free times of a procedure that can be booked online, but never why other times are missing. A booking is checked with the same rule.

Related parts:

- [Business working hours](../../working-hour/working-hours/spec.md)
- [Employee shifts](../shifts/spec.md)
- [Booking page](../../appointment/online-booking/spec.md)
- [Time off](../../time-off/time-off-entries/spec.md)
- [No double booking](../../appointment/appointment-double-booking/spec.md)

### Technical details

- `Inputs`: Business working hours, weekly hours of the employee, time off, existing appointments, procedure duration, booking lead and horizon.
- `Output`: Start times of an employee for each date of a period of 1 to 42 dates; dates without any are left out.

## Requirements

### Requirement: Availability inside business hours
The system SHALL treat availability as the intersection of the working time of the employee and business working hours, minus time off and existing appointments (including buffers). Until shifts can be managed, the working time comes from the weekly hours of the employee.

#### Scenario: Shift outside opening hours
- **WHEN** an employee works 08:00–10:00 and the business opens at 09:00
- **THEN** slots before 09:00 are not offered

#### Scenario: Day off
- **WHEN** the weekly hours of the employee have no period on Saturday
- **THEN** no slots are offered on Saturdays

#### Scenario: No weekly hours saved
- **WHEN** no weekly hours were ever saved for the employee
- **THEN** the business working hours are used

#### Scenario: Business without hours
- **WHEN** the business has no saved working hours or is closed on that day
- **THEN** no slots are offered

#### Scenario: Time off
- **WHEN** the employee has time off from 12:00 to 15:00
- **THEN** no slot is offered whose visit would touch this period

### Requirement: Public free times
The system SHALL tell anyone the free start times of an employee for a procedure that can be booked online, for a period of 1 to 42 dates in the time zone of the business. Each time MUST leave room for the full duration and pause, and be inside the booking lead and horizon.

#### Scenario: Around a visit
- **WHEN** the employee works 09:00–13:00, is busy 10:00–11:10, and the procedure takes 60 minutes without a pause
- **THEN** 09:00, 11:10, 11:25, 11:40 and 11:55 are offered

#### Scenario: Pause into the next visit
- **WHEN** the visit itself would fit before the next one but its pause would not
- **THEN** the time is not offered

#### Scenario: Lead time and horizon
- **WHEN** the business needs 3 hours of lead time and allows 30 days ahead
- **THEN** no time sooner than 3 hours or later than 30 days from now is offered

#### Scenario: Personal duration
- **WHEN** the employee has their own duration for the procedure
- **THEN** it is used

#### Scenario: Clock change
- **WHEN** the clocks change on a day in the period
- **THEN** every offered time exists on that day, and none is offered twice

#### Scenario: Invalid period
- **WHEN** the last date is before the first, or the period has more than 42 dates
- **THEN** validation fails

#### Scenario: Cannot be booked
- **WHEN** the business is not public, or the employee or procedure cannot be booked online
- **THEN** the response is 404

### Requirement: No private data in free times
The public answer SHALL contain only start times. It MUST NOT say why other times are not offered.

#### Scenario: Booked and off
- **WHEN** one day is fully booked and the employee is on sick leave on another
- **THEN** both days look the same in the answer
