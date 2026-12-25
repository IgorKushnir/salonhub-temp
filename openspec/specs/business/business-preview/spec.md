# business-preview Specification

## Purpose

Defines what a client sees on a business profile page, including its rating.

### Story

The profile page shows the business name, description, address, working hours, contacts, procedures, team and rating. The rating and number of reviews come only from published reviews.

Related parts:

- [Business listing and public visibility](../business-listing/spec.md)
- [Rating aggregates](../../review/review-ratings/spec.md)
- [Business location](../../location/locations/spec.md)
- [Business working hours](../../working-hour/working-hours/spec.md)

### Technical details

- `rating_avg`: 0–5 with one decimal; 0 when there are no reviews.
- `reviews_count`: Number of published reviews.
- `location, working_hours, procedures, employees`: Included as nested read models; only active procedures and bookable employees are shown to clients.

## Requirements

### Requirement: Rating aggregate
The system SHALL expose `rating_avg` (0–5, one decimal) and `reviews_count` on a business, derived from its published reviews only.

#### Scenario: No reviews
- **WHEN** a business has no published reviews
- **THEN** `rating_avg` is 0 and `reviews_count` is 0

### Requirement: Client-facing details
The system SHALL show clients only active procedures and bookable employees, and MUST NOT include owner contact data or internal notes.

#### Scenario: Inactive procedure
- **WHEN** a business has an `INACTIVE` procedure
- **THEN** it is absent from the public details
