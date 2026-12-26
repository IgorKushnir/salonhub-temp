# booking-settings Specification

## Purpose

Defines the page where a business decides how soon before the start and how far ahead clients can book online.

### Story

A master who needs time to prepare does not want a booking for the next half hour. A salon that plans one month ahead does not want bookings for the next year. On this page an owner or manager sets both limits.

The limits are for clients who book online. Staff can always record a visit at any free time. Clients cannot book online yet, so the page says that the limits will apply once they can.

Related parts:

- [Business editing](../business-editing/spec.md), which defines the allowed values
- [Appointment creation](../../appointment/appointments/spec.md)

### Technical details

- `Minimum time before a visit`: almost at once (1 hour), needs time (3 hours), only in advance (6 hours) or other.
- `Other`: no limit, 15 or 30 minutes, 2, 4, 5, 8 or 12 hours, 1, 2 or 3 days.
- `How far ahead`: up to 1 month (30 days), 2 months (60 days), 3 months (90 days), half a year (180 days) or a year (365 days).
- `Defaults`: 1 hour and 2 months.

## Requirements

### Requirement: Booking settings page
The web app SHALL let the `OWNER` and `MANAGER` choose both limits on one page, reachable from a card on the business home page that shows the current values. The page MUST say that the limits do not apply to visits recorded by staff.

#### Scenario: New business
- **WHEN** the page of a new business is opened
- **THEN** "1 hour" and "up to 2 months" are chosen

#### Scenario: Save
- **WHEN** the user chooses 3 hours and 3 months and saves
- **THEN** the page confirms it, and both are still chosen after a reload

#### Scenario: Other time
- **WHEN** the user chooses "other"
- **THEN** a list of times appears, and saving without a choice shows an error

#### Scenario: Stored value outside the options
- **WHEN** the stored limits are 100 minutes and 45 days
- **THEN** both are shown as chosen, and saving without changes keeps them

#### Scenario: Employee
- **WHEN** an `EMPLOYEE` opens the home page of the business or the address of this page
- **THEN** there is no card, and the page says that they have no access

#### Scenario: Failed save
- **WHEN** the request fails
- **THEN** an error is shown and the choice stays

### Requirement: Limits do not affect staff
The system SHALL NOT apply the limits to visits recorded by staff or to visits that already exist.

#### Scenario: Shorter horizon
- **WHEN** the horizon is reduced to 30 days while a visit in 60 days exists
- **THEN** the visit stays scheduled

#### Scenario: Staff book beyond the horizon
- **WHEN** the horizon is 30 days and a manager records a visit in 60 days
- **THEN** it is created
