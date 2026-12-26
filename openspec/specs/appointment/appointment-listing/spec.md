# appointment-listing Specification

## Purpose

Defines the list of visits of a business: who sees which visits, and how to filter and sort them.

### Story

Staff open "Visits" to see what is planned and what has happened. The newest dates come first. They narrow the list by period, procedures, employees and status, and sort it by client, date or price. Every visit can be opened, and its menu has the common actions.

Owners and managers see all visits of the business. An employee sees only their own.

Related parts:

- [Appointment creation](../appointments/spec.md)
- [Appointment editing](../appointment-editing/spec.md)
- [Appointment status changes](../appointment-status-changes/spec.md)
- [Calendar](../../calendar/calendar-view/spec.md)
- [Client details](../../client/client-preview/spec.md)

### Technical details

Each visit shows:

- `Client`: first and last name; "Deleted client" when the record was anonymized.
- `Procedure`: its current name, also when it was deleted.
- `Employee`: first and last name, also when they were deleted.
- `Date and time`: start and end in the time zone of the business.
- `Price`: the price stored on the visit.
- `Status`: scheduled, completed, cancelled or no-show.

Filters, which work together:

- `Period`: all time, today, tomorrow, this week (from Monday) or this month, by the start of the visit in the time zone of the business.
- `Procedures`: one or more.
- `Employees`: one or more; not shown to an `EMPLOYEE`.
- `Status`: one or all.

Sorting:

- `Date`: latest first by default, or earliest first.
- `Client`: by first name, then last name, in both directions.
- `Price`: in both directions.

## Requirements

### Requirement: Access to visits
The system SHALL give the `OWNER` and `MANAGER` all visits of the business and an `EMPLOYEE` only the visits they perform. To anyone else the business MUST look as if it does not exist.

#### Scenario: Manager
- **WHEN** a manager requests the visits
- **THEN** visits of all employees are returned, including inactive and deleted ones

#### Scenario: Employee
- **WHEN** an `EMPLOYEE` requests the visits, with or without a filter by a colleague
- **THEN** no visit of a colleague is returned

#### Scenario: Stranger
- **WHEN** a signed-in user who does not work in the business requests its visits
- **THEN** the response is 404

### Requirement: Filter, sort and paginate visits
The system SHALL filter visits by period, procedures, employees, client and status, sort them by date, client or price, and return them in pages with the total number. The order MUST be stable, so that no visit is repeated or skipped between pages.

#### Scenario: Default order
- **WHEN** visits are requested without sorting
- **THEN** the latest start comes first

#### Scenario: Several filters
- **WHEN** two employees and the status `SCHEDULED` are chosen
- **THEN** only scheduled visits of these two are returned

#### Scenario: Period boundaries
- **WHEN** the period is one day and visits start at 00:00 of that day and 00:00 of the next one
- **THEN** only the first is returned

#### Scenario: Equal prices
- **WHEN** 30 visits have the same price and are sorted by price in pages of 20
- **THEN** the two pages together contain each visit once

#### Scenario: Unknown sorting
- **WHEN** an unknown sort value is sent
- **THEN** validation fails

### Requirement: Visits page
The web app SHALL show the visits with the filters, sorting and fields listed above, a menu of actions for each visit and a button to create one. It MUST be reachable from a card on the business home page for everyone who works there.

#### Scenario: Today near midnight
- **WHEN** the browser is in another time zone, where it is already tomorrow
- **THEN** the period "today" shows the visits of the current day of the business

#### Scenario: Shared address
- **WHEN** the user sets filters and sorting and reloads the page
- **THEN** the same filters and sorting are applied

#### Scenario: More visits
- **WHEN** there are more visits than fit on one page
- **THEN** the rest can be loaded from the page

#### Scenario: No visits
- **WHEN** the business has no visits
- **THEN** the page explains it and offers to create the first one

#### Scenario: Nothing matches
- **WHEN** no visit matches the filters
- **THEN** the page says so and offers to clear the filters

#### Scenario: Small screen
- **WHEN** the page is opened at a width of 375 pixels
- **THEN** each visit is shown as a card, sorting is still available and nothing scrolls sideways

#### Scenario: Loading fails
- **WHEN** the list cannot be loaded
- **THEN** an error with a way to try again is shown
