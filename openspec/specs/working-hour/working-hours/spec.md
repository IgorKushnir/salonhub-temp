# working-hours Specification

## Purpose

Defines the weekly opening hours of a business.

### Story

The owner sets, for each day of the week, when the business opens and closes, or marks the day as closed. These hours limit the times clients can book.

Related parts:

- [Business creation](../../business/businesses/spec.md)
- [Availability](../../shift/shift-availability/spec.md)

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
