# calendar-view Specification

## Purpose

Defines the calendar of a business: visits placed on a grid of time for one day or one week, and who sees which visits.

### Story

In the morning a manager opens the calendar and sees today. Every employee has a column, and every visit is a block at its time. Gaps are free time. Shaded areas are outside working time, so it is clear at a glance who is in and who is off.

To plan further ahead, the manager switches to the week of one employee and sees seven days next to each other.

An employee opens the same page and sees only their own column and their own visits.

Related parts:

- [Calendar navigation](../calendar-navigation/spec.md)
- [Booking from the calendar](../calendar-booking/spec.md)
- [Appointment listing](../../appointment/appointment-listing/spec.md)
- [Weekly hours of an employee](../../shift-template/shift-templates/spec.md)
- [Business working hours](../../working-hour/working-hours/spec.md)

### Technical details

Each visit shows, as far as its height allows and in this order:

- `Time`: start and end in the time zone of the business.
- `Procedure`: its current name, also when it was deleted.
- `Client`: first and last name; "Deleted client" when the record was anonymized.
- `Status`: scheduled, completed or no-show, by color and by a text for screen readers.
- `Pause`: a pale strip below the visit until the employee is free again.

Columns:

- `Day, all employees`: active employees who perform at least one procedure, and anyone else who has a visit on that day.
- `Day, one employee`: only the chosen one.
- `Week`: Monday to Sunday of the chosen employee.

Working time of an employee on a date:

- `Weekly hours saved`: the period of that weekday, limited to the hours of the business. No period means a day off.
- `No weekly hours saved`: the hours of the business.
- `Business closed`: a day off for everyone.
- `No hours saved at all`: nothing is shaded.

Visible hours:

- `Range`: from the earliest start to the latest end of the working time and visits on the page, in full hours.
- `No working time on the page`: 09:00 to 19:00 takes its place, also when there are visits, so that there are always gaps to click.

## Requirements

### Requirement: Visits of a period
The system SHALL return all visits of a business, except cancelled ones, that touch a period of 1 to 7 dates in the time zone of the business, ordered by start and without pages. They can be limited to one employee.

#### Scenario: Week of one employee
- **WHEN** a manager requests seven dates and one employee
- **THEN** all scheduled, completed and no-show visits of this employee in these dates are returned

#### Scenario: Cancelled visit
- **WHEN** a visit in the period was cancelled
- **THEN** it is not returned

#### Scenario: Visit across midnight
- **WHEN** a visit starts at 23:30 and ends at 00:30, and only the second date is requested
- **THEN** it is returned

#### Scenario: Boundary of the period
- **WHEN** a visit starts at 00:00 of the date after the last one, or ends with its pause at 00:00 of the first one
- **THEN** it is not returned

#### Scenario: Busy week
- **WHEN** the period has 300 visits
- **THEN** all 300 are returned

#### Scenario: Invalid period
- **WHEN** the last date is before the first, or the period has more than 7 dates
- **THEN** validation fails

### Requirement: Access to the calendar
The system SHALL give the `OWNER` and `MANAGER` the visits of all employees and an `EMPLOYEE` only their own. To anyone else the business MUST look as if it does not exist.

#### Scenario: Employee asks for a colleague
- **WHEN** an `EMPLOYEE` requests the calendar, with or without the id of a colleague
- **THEN** no visit of a colleague is returned

#### Scenario: Stranger
- **WHEN** a signed-in user who does not work in the business requests its calendar
- **THEN** the response is 404

#### Scenario: Employee opens the page
- **WHEN** an `EMPLOYEE` opens the calendar
- **THEN** it shows only their column and offers no choice of employee

### Requirement: Day view
The web app SHALL show one date with a column for each employee described above, or for the chosen one.

#### Scenario: Two employees
- **WHEN** two active employees perform procedures and one of them has a visit at 10:00
- **THEN** both have a column, and the visit is in the right one at 10:00

#### Scenario: Receptionist
- **WHEN** an active employee performs no procedures and has no visit on that day
- **THEN** they have no column

#### Scenario: Former employee
- **WHEN** an employee who was deleted later had a visit on the shown date
- **THEN** their column with their name and the visit is shown

#### Scenario: Nobody performs procedures
- **WHEN** no active employee performs a procedure and the day has no visits
- **THEN** the page explains it and, for an owner or manager, links to the procedures and employees

### Requirement: Week view
The web app SHALL show the seven days of a week, from Monday, for one employee, and mark today.

#### Scenario: Week across two months
- **WHEN** the week of 31 December 2026 is shown
- **THEN** the columns are 28 December to 3 January

#### Scenario: Today
- **WHEN** the shown week contains today in the time zone of the business
- **THEN** its heading is highlighted

### Requirement: Visits on the grid
The web app SHALL place each visit at its time in the time zone of the business, with a height that matches its duration, and show the content listed above. Status MUST NOT be shown by color alone.

#### Scenario: Browser in another time zone
- **WHEN** the browser is in New York and a visit of a business in Kyiv starts at 10:00 there
- **THEN** it is placed at 10:00

#### Scenario: Short visit
- **WHEN** a visit takes 15 minutes
- **THEN** at least its start and procedure are readable, and its full data is available to a screen reader

#### Scenario: Pause
- **WHEN** a visit ends at 11:00 and has a pause of 10 minutes
- **THEN** the pause is shown until 11:10 and does not look like a part of the visit

#### Scenario: Over midnight
- **WHEN** a visit runs from 23:30 to 00:30 and the week is shown
- **THEN** one part ends the first day and the other starts the next day, and both open the same visit

#### Scenario: Clock change
- **WHEN** a visit of 60 minutes starts at 03:30 on the day when clocks go back at 04:00
- **THEN** it is shown from 03:30 with the height of 60 minutes

### Requirement: Working time on the grid
The web app SHALL shade the time outside the working time of each column and name a day off as such. Visits on shaded time MUST still be shown.

#### Scenario: Shorter day
- **WHEN** the employee works 12:00–18:00 and the business is open 09:00–19:00
- **THEN** 09:00–12:00 and 18:00–19:00 are shaded in this column

#### Scenario: Day off
- **WHEN** the weekly hours of the employee have no period on Saturday
- **THEN** the Saturday column is shaded and says "Day off"

#### Scenario: Visit on a day off
- **WHEN** a visit was recorded on a day off
- **THEN** it is shown on top of the shaded column

#### Scenario: Visit before opening
- **WHEN** the business opens at 09:00 and a visit starts at 07:30
- **THEN** the grid starts at 07:00

#### Scenario: No hours saved
- **WHEN** neither the business nor the employee has saved hours and there are no visits
- **THEN** the grid shows 09:00 to 19:00 without shading

#### Scenario: Visits without working time
- **WHEN** there is no working time on the page, and the only visit is from 20:00 to 21:00
- **THEN** the grid shows 09:00 to 21:00

### Requirement: Current time
The web app SHALL mark the current time with a line on today, and move it while the page is open.

#### Scenario: Time passes
- **WHEN** the page stays open for ten minutes
- **THEN** the line is ten minutes further down

#### Scenario: Another day
- **WHEN** the shown period does not contain today
- **THEN** there is no line

### Requirement: Loading, errors and small screens
The web app SHALL keep the toolbar usable while visits load or fail to load, and MUST NOT show a failed or unfinished period as free. On a small screen only the grid itself MAY scroll sideways.

#### Scenario: Loading fails
- **WHEN** the visits cannot be loaded
- **THEN** an error with a way to try again is shown instead of an empty grid

#### Scenario: Next week is loading
- **WHEN** the user opens the next week
- **THEN** the visits of the previous week disappear, and the page shows that it is loading

#### Scenario: Small screen
- **WHEN** the page is opened at a width of 375 pixels
- **THEN** the page does not scroll sideways, and the times and headings stay visible while the grid scrolls
