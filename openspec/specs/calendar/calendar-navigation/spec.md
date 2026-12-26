# calendar-navigation Specification

## Purpose

Defines how staff move between dates, between day and week, and between employees in the calendar.

### Story

The calendar opens on today. A client asks for "some time next Thursday", so the manager moves forward with the arrows or picks the date. "Today" always leads back.

Next to it, the manager switches between day and week and chooses an employee. A click on the name of an employee in the day view opens their week, and a click on a day in the week view opens that day.

The address of the page remembers all of this. A reload, the back button or a link sent to a colleague shows the same thing.

Related parts:

- [Calendar view](../calendar-view/spec.md)
- [Booking from the calendar](../calendar-booking/spec.md)
- [Employee listing](../../employee/employee-listing/spec.md)

### Technical details

- `View`: day (default) or week.
- `Date`: today in the time zone of the business by default. In the week view, any date of the week.
- `Employee`: all (default, only in the day view) or one. Not shown to an `EMPLOYEE`, or when the business has a single employee.
- `Employee of the week view`: when none is chosen, the first active employee in the staff list who performs a procedure, or else the first in the list.

## Requirements

### Requirement: Open the calendar
The web app SHALL make the calendar reachable from a card on the business home page for everyone who works there. It MUST open on today in the day view.

#### Scenario: First visit
- **WHEN** a manager opens the calendar from the card
- **THEN** today is shown with all employees

#### Scenario: Today near midnight
- **WHEN** the browser is in another time zone, where it is already tomorrow
- **THEN** the current day of the business is shown

### Requirement: Move between dates
The calendar SHALL offer previous, next, today and a date picker, and show the date or week as a title in the current language. Previous and next MUST move by one day in the day view and by seven days in the week view.

#### Scenario: Next day
- **WHEN** 31 December is shown in the day view and the user chooses next
- **THEN** 1 January is shown

#### Scenario: Next week
- **WHEN** the week of 21 to 27 December is shown and the user chooses next
- **THEN** 28 December to 3 January is shown

#### Scenario: Back to today
- **WHEN** another month is shown and the user chooses "Today"
- **THEN** the day or week with today is shown, in the same view

#### Scenario: Pick a date
- **WHEN** the user opens the date picker from the title and chooses a date
- **THEN** that day, or the week that contains it, is shown

### Requirement: Switch the view
The calendar SHALL let the user switch between day and week and keep the date and the chosen employee.

#### Scenario: Day to week with an employee
- **WHEN** Thursday is shown for one employee and the user chooses the week
- **THEN** the week with this Thursday is shown for the same employee

#### Scenario: Day to week with all employees
- **WHEN** the day view shows all employees and the user chooses the week
- **THEN** the week of the default employee is shown, and the choice of employee names them

#### Scenario: From a column of the day
- **WHEN** the user clicks the name of an employee above a column
- **THEN** the week of this employee is shown

#### Scenario: From a column of the week
- **WHEN** the user clicks the heading of Tuesday
- **THEN** the day view shows this Tuesday for the same employee

### Requirement: Choose an employee
The calendar SHALL let the `OWNER` and `MANAGER` choose one of the employees who are not deleted, with inactive ones marked, and in the day view also all of them.

#### Scenario: Inactive employee
- **WHEN** the user chooses an employee who is switched off
- **THEN** their past visits are shown

#### Scenario: Business with one employee
- **WHEN** the business has one employee
- **THEN** no choice of employee is shown, and both views show this employee

### Requirement: Shareable address
The web app SHALL keep view, date and employee in the address of the page. Values that are unknown or not allowed MUST be replaced by the defaults without an error.

#### Scenario: Reload
- **WHEN** the user reloads the page on a week of one employee
- **THEN** the same week and employee are shown

#### Scenario: Back button
- **WHEN** the user moves two weeks forward and presses the back button once
- **THEN** the week in between is shown

#### Scenario: Broken address
- **WHEN** the address has the date `2026-02-31` or the employee of another business
- **THEN** today or the default employee is shown

#### Scenario: Link opened by an employee
- **WHEN** an `EMPLOYEE` opens a link with the id of a colleague
- **THEN** their own calendar is shown
