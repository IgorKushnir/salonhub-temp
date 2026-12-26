# shift-templates Specification

## Purpose

Defines the weekly hours of an employee, a repeating pattern that generates shifts.

### Story

Most people work the same days every week. An owner or manager sets the weekly hours of an employee on a tab of their page, and employees can change their own. The page suggests the working hours of the business.

Shifts for a period are generated from this pattern. Manually edited shifts are not overwritten, and new weekly hours do not change existing shifts.

Related parts:

- [Employee shifts](../../shift/shifts/spec.md)
- [Employee creation](../../employee/employees/spec.md)
- [Employee editing and permissions](../../employee/employee-editing/spec.md)
- [Working hours of the business](../../working-hour/working-hours/spec.md)
- [Calendar](../../calendar/calendar-view/spec.md)

### Technical details

- `employee_id`: The employee.
- `weekday`: 1–7, Monday is 1; at most one period per day, none means a day off.
- `start / end`: `HH:mm`; end later than start.
- `generate`: Takes a date range and creates shifts from the pattern.

## Requirements

### Requirement: Weekly shift templates
The system SHALL let a manager define a weekly pattern per employee and generate shifts from it for a date range. Generating MUST NOT overwrite a shift that was edited by hand.

#### Scenario: Generate a month
- **WHEN** a template has Mon–Fri 09:00–18:00 and a month is generated
- **THEN** one shift exists per weekday of that month

#### Scenario: Manual shift kept
- **WHEN** a date already has a manually edited shift
- **THEN** generation leaves it unchanged

### Requirement: Save the weekly hours
The system SHALL save the weekly hours of an employee as a whole week that replaces the previous one, with at most one period per weekday. A weekday without a period is a day off. Shifts that already exist MUST NOT change.

#### Scenario: Save again
- **WHEN** an employee with saved hours gets a new week
- **THEN** only the new week is stored, ordered from Monday to Sunday

#### Scenario: Two periods on one day
- **WHEN** the week contains Monday twice
- **THEN** validation fails and the previous week stays

#### Scenario: End before start
- **WHEN** a day runs from 18:00 to 09:00
- **THEN** validation fails and the previous week stays

#### Scenario: Existing shifts
- **WHEN** the weekly hours change after shifts were generated
- **THEN** the shifts stay as they are

### Requirement: Working hours tab
The web app SHALL show the seven weekdays from Monday, each with a checkbox for working or day off and the start and end time. For an employee without saved hours it MUST suggest the working hours of the business, or Monday to Friday 09:00–19:00 when the business has none.

#### Scenario: New employee
- **WHEN** the user creates an employee without opening this tab
- **THEN** the suggested hours are saved with the employee

#### Scenario: Existing employee without hours
- **WHEN** the user opens the tab of an employee without hours and leaves without saving
- **THEN** the suggested hours are shown and nothing is stored

#### Scenario: Day off
- **WHEN** the user unchecks Friday and saves
- **THEN** Friday is shown as a day off after a reload

#### Scenario: Inverted hours on the tab
- **WHEN** the user sets a day from 18:00 to 09:00 and saves
- **THEN** an error is shown at that day and no request is sent
