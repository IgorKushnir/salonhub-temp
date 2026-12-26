# working-hours Specification

## Purpose

Defines the weekly opening hours of a business.

### Story

The owner sets, for each day of the week, when the business opens and closes, or marks the day as closed. These hours limit the times clients can book.

A new business starts from a suggested week: Monday to Friday 09:00–19:00, with a closed weekend. It counts only after the owner saves it. The week is always saved as a whole.

Related parts:

- [Business creation](../../business/businesses/spec.md)
- [Business home page](../../business/business-home/spec.md)
- [Business editing and access](../../business/business-editing/spec.md)
- [Availability](../../shift/shift-availability/spec.md)
- [Calendar](../../calendar/calendar-view/spec.md)

### Technical details

- `business_id`: The business.
- `weekday`: 1–7, Monday is 1; one entry per weekday.
- `opens_at / closes_at`: `HH:mm`, local to the business timezone; opening must be earlier than closing.
- `is_closed`: When true, times are not needed.

## Requirements

### Requirement: Working hours
The system SHALL define one entry per weekday with `opens_at`, `closes_at` and `is_closed`. A weekday MUST NOT have more than one entry, and `opens_at` MUST be earlier than `closes_at` unless the day is closed.

#### Scenario: Closed day
- **WHEN** Sunday has `is_closed = true`
- **THEN** no opening or closing time is required for it

#### Scenario: Inverted hours
- **WHEN** `opens_at` is 18:00 and `closes_at` is 09:00 on an open day
- **THEN** validation fails

#### Scenario: Duplicate weekday
- **WHEN** two entries exist for Monday
- **THEN** the operation is rejected

### Requirement: Replace the week
The system SHALL save the working hours of a business as a whole week in one request that replaces the previous one. Either all days are saved or none.

#### Scenario: Save again
- **WHEN** a business with saved hours sends a new week
- **THEN** only the new week is stored, ordered from Monday to Sunday

#### Scenario: One invalid day
- **WHEN** one of the days closes before it opens
- **THEN** the request is rejected and the previous week stays

#### Scenario: Saved from two tabs
- **WHEN** two weeks are saved at the same moment
- **THEN** the business has exactly one of them, without a mix of days

### Requirement: Working hours page
The web app SHALL show the seven weekdays from Monday, each with a checkbox for open or closed and the opening and closing time. A business without saved hours MUST start from Monday to Friday 09:00–19:00 with a closed weekend, which is stored only when the user saves.

#### Scenario: First visit
- **WHEN** the owner opens the page for the first time and leaves without saving
- **THEN** the suggested hours are shown and nothing is stored

#### Scenario: Close a day
- **WHEN** the user unchecks Friday and saves
- **THEN** Friday is shown as closed after a reload

#### Scenario: Inverted hours on the page
- **WHEN** the user sets a day from 18:00 to 09:00 and saves
- **THEN** an error is shown at that day and no request is sent

#### Scenario: Unusual time
- **WHEN** a stored time is not in the list of choices, for example 09:10
- **THEN** it is still shown and kept
