# calendar-booking Specification

## Purpose

Defines how staff create, open and change visits directly from the calendar, and how the calendar stays up to date.

### Story

A client calls. The manager sees a gap at 15:00 in the column of an employee and clicks it. The visit form opens with this employee, date and time, so only the client and the procedure are missing. After saving, the visit is in the gap.

A click on a visit opens the same dialog as in the list of visits. There it can be changed, completed, marked as a no-show or cancelled, and the calendar shows the result at once.

The calendar is often open all day at the reception while colleagues work on their phones. It therefore refreshes by itself.

Related parts:

- [Calendar view](../calendar-view/spec.md)
- [Calendar navigation](../calendar-navigation/spec.md)
- [Appointment creation](../../appointment/appointments/spec.md)
- [Appointment editing](../../appointment/appointment-editing/spec.md)
- [Appointment status changes](../../appointment/appointment-status-changes/spec.md)

### Technical details

What the form starts with:

- `Click on a free time`: the employee and date of the column, and the quarter of an hour that was clicked.
- `Create button, one employee shown`: this employee and the shown date; in the week view today, when it is in the shown week, or else Monday.
- `Create button, all employees shown`: only the date.

A chosen procedure may not fit the clicked time, for example because the next visit starts too early. All rules for free times stay as they are in the form.

## Requirements

### Requirement: Create a visit from a free time
The calendar SHALL open the visit form with the employee, date and time of the place that was clicked. This MUST also work on shaded time and days off, because staff may book any free time.

#### Scenario: Click on a gap
- **WHEN** a manager clicks 15:00 in the column of an employee
- **THEN** the form opens with this employee, the date and 15:00

#### Scenario: Quarter of an hour
- **WHEN** the user clicks the place between 15:15 and 15:30
- **THEN** the form starts with 15:15

#### Scenario: Day off
- **WHEN** the user clicks 12:00 on a day off
- **THEN** the form opens with 12:00

#### Scenario: Column that cannot be booked
- **WHEN** the user clicks a free time of an inactive or deleted employee
- **THEN** no form opens

#### Scenario: Saved
- **WHEN** the visit is saved
- **THEN** the form closes and the visit is on the calendar without a reload

### Requirement: Keep the clicked time
The form SHALL keep the clicked time until a procedure is chosen. If the visit then fits, the time MUST be chosen; if not, the form MUST say so and let the user choose another one.

#### Scenario: The visit fits
- **WHEN** the user clicked 15:00 and chooses a procedure of 60 minutes, and the employee is free until 17:00
- **THEN** 15:00 is chosen

#### Scenario: The visit does not fit
- **WHEN** the user clicked 15:00 and chooses a procedure of 60 minutes, and the next visit starts at 15:30
- **THEN** no time is chosen, and the form says that 15:00 is not free for this procedure

#### Scenario: Another date or employee
- **WHEN** the user changes the date or the employee in the form before choosing a time
- **THEN** the clicked time is still used if it is free there

### Requirement: Create a visit with the button
The calendar SHALL have a button that opens the visit form with the values listed above, so that a visit can be created without a mouse and at hours that are not visible.

#### Scenario: All employees
- **WHEN** the day view shows all employees on 31 December and the user presses the button
- **THEN** the form opens with 31 December and without an employee

#### Scenario: Keyboard only
- **WHEN** the user works only with the keyboard
- **THEN** they can create a visit with the button and open every visit on the grid

### Requirement: Open a visit
The calendar SHALL open the visit dialog for the visit that was clicked, with the same fields and actions as in the list of visits.

#### Scenario: Scheduled visit
- **WHEN** the user clicks a scheduled visit
- **THEN** the dialog opens with its data, and no new visit is started

#### Scenario: Moved to another day
- **WHEN** the user changes the date of a visit in the dialog and saves
- **THEN** the visit leaves its old place, and the calendar stays on the shown period

#### Scenario: Cancelled
- **WHEN** the user cancels a visit from the dialog
- **THEN** it disappears from the calendar and its time can be clicked

#### Scenario: Completed
- **WHEN** the user completes a visit from the dialog
- **THEN** it stays in place and looks completed

### Requirement: Stay up to date
The calendar SHALL show changes made by others within five minutes while the page is visible, and at once when the user returns to it. A refresh MUST NOT close an open dialog or lose entered values.

#### Scenario: Colleague books
- **WHEN** a colleague creates a visit on another device
- **THEN** it appears within five minutes without a reload

#### Scenario: Refresh while typing
- **WHEN** the calendar refreshes while the visit form is open
- **THEN** the entered values stay

#### Scenario: Refresh fails
- **WHEN** a refresh in the background fails
- **THEN** the visits stay visible, and the page says that they may be out of date
