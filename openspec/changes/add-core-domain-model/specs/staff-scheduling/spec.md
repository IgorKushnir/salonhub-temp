# Spec Delta

## Purpose

Defines when each employee works: concrete shifts, repeating weekly templates and time off, which together decide available booking slots.

## ADDED Requirements

### Requirement: Shifts
The system SHALL define an employee shift with date, start time and end time, local to the business. End MUST be later than start, and shifts of one employee on the same date MUST NOT overlap.

#### Scenario: Overlapping shifts
- **WHEN** an employee has 09:00–13:00 and another shift 12:00–18:00 on the same date
- **THEN** the second is rejected

#### Scenario: End before start
- **WHEN** a shift is 18:00–09:00
- **THEN** validation fails

### Requirement: Weekly shift templates
The system SHALL let a manager define a weekly pattern per employee (weekday, start, end) and generate shifts from it for a date range. Generating MUST NOT overwrite a shift that was edited by hand.

#### Scenario: Generate a month
- **WHEN** a template has Mon–Fri 09:00–18:00 and a month is generated
- **THEN** one shift exists per weekday of that month

#### Scenario: Manual shift kept
- **WHEN** a date already has a manually edited shift
- **THEN** generation leaves it unchanged

### Requirement: Time off
The system SHALL record time off for an employee as a date-time range with a type (`VACATION`, `SICK`, `OTHER`) and optional note. Time off MUST remove availability for that range.

#### Scenario: Vacation blocks booking
- **WHEN** an employee has vacation covering Tuesday
- **THEN** no online slots exist for that employee on Tuesday

### Requirement: Existing appointments on conflict
The system SHALL refuse to add time off or shorten a shift over a scheduled appointment unless the manager first reschedules or cancels it, and MUST list the conflicting appointments.

#### Scenario: Conflict listed
- **WHEN** time off is added over a scheduled appointment
- **THEN** the request fails and returns that appointment

### Requirement: Availability inside business hours
The system SHALL treat availability as the intersection of shift time, business working hours, minus time off and existing appointments (including buffers).

#### Scenario: Shift outside opening hours
- **WHEN** a shift runs 08:00–10:00 and the business opens at 09:00
- **THEN** slots before 09:00 are not offered
