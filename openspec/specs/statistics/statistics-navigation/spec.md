# statistics-navigation Specification

## Purpose

Defines how the user chooses the week or month and the employee on the statistics page, and how the page address keeps that choice.

### Story

The page opens on the current month. The owner switches to weeks and steps back with the arrow to compare, or picks a date to jump further. "Today" leads back. To see how one person is doing, the owner chooses them from the list.

A reload, the back button or a link sent to the manager shows the same numbers.

Related parts:

- [What is counted](../statistics/spec.md)
- [Statistics page](../statistics-view/spec.md)

### Technical details

The address remembers:

- `View`: month (default) or week.
- `Date`: any date of the shown period; today in the time zone of the business by default.
- `Employee`: all (default) or one.
- `Chart`: revenue (default) or visits.

## Requirements

### Requirement: Choose the period
The page SHALL open on the current month of the business and let the user switch between month and week, move to the previous or next period, pick a date and return to today. The chosen range MUST be written above the numbers. Future periods can be opened.

#### Scenario: Previous month
- **WHEN** the user presses the previous arrow in a month
- **THEN** the numbers of the month before are shown

#### Scenario: Week of a picked date
- **WHEN** in the week view the user picks a Thursday
- **THEN** the week from Monday to Sunday around it is shown

#### Scenario: Back to today
- **WHEN** the user presses "Today" in an old period
- **THEN** the current week or month is shown

### Requirement: Choose the employee
The page SHALL let the user choose all employees or one of the current staff. The choice MUST NOT be shown when the business has a single employee.

#### Scenario: One employee
- **WHEN** the user chooses an employee
- **THEN** all numbers on the page are of that employee

#### Scenario: Owner works alone
- **WHEN** the business has one employee
- **THEN** there is no employee choice

### Requirement: Address of the statistics
The page SHALL keep the view, date, employee and chart in its address. A value that means nothing MUST be replaced by the default.

#### Scenario: Reload
- **WHEN** the user reloads a page that shows a chosen week of one employee
- **THEN** the same week and employee are shown

#### Scenario: Unknown employee in the address
- **WHEN** the address names an employee who is not in the staff list
- **THEN** all employees are shown
