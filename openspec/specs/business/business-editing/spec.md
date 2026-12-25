# business-editing Specification

## Purpose

Defines which business fields the owner can change and the booking rules they control.

### Story

The owner (or a manager) updates the public profile, contact details and booking rules. Booking rules decide how soon before the start a client may book, and how far ahead.

Related parts:

- [Business creation](../businesses/spec.md)
- [Business publication status](../business-status/spec.md)
- [Employee editing and permissions](../../employee/employee-editing/spec.md)

### Technical details

- `name, description, category_id, phones, social_links`: Free to change.
- `slug`: Can change while `DRAFT`; after publishing a change keeps the old slug as a redirect (future) and must stay unique.
- `booking_min_lead_minutes`: Earliest bookable moment is now plus this many minutes.
- `booking_max_horizon_days`: Latest bookable moment is now plus this many days.
- `type, owner_id, status, currency, rating_avg, reviews_count`: Not editable through the update contract.

## Requirements

### Requirement: Editable fields
The system SHALL allow updating profile, contact, booking settings and timezone, and MUST reject changes to owner, status, rating aggregates and type through the update contract.

#### Scenario: Change description
- **WHEN** an owner updates the description
- **THEN** the new text is saved

#### Scenario: Read-only field
- **WHEN** an update payload contains `rating_avg`
- **THEN** validation fails

### Requirement: Booking settings
The system SHALL hold `booking_min_lead_minutes` (integer ≥ 0, default 60) and `booking_max_horizon_days` (integer 1–365, default 60). Online booking MUST NOT accept a start earlier than now plus lead time or later than now plus the horizon.

#### Scenario: Too soon
- **WHEN** lead time is 60 minutes and a client books a slot starting in 30 minutes
- **THEN** the booking is rejected

#### Scenario: Too far ahead
- **WHEN** horizon is 60 days and a client books a slot 90 days away
- **THEN** the booking is rejected

#### Scenario: Out of range
- **WHEN** the horizon is 400 days
- **THEN** validation fails
