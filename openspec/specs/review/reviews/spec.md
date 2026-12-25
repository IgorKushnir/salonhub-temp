# reviews Specification

## Purpose

Defines how a client leaves a review after a visit.

### Story

After an appointment is completed, the client can rate it from 1 to 5 stars and write a comment. A visit can be reviewed once, and only by the person who booked it.

Related parts:

- [Review replies](../review-replies/spec.md)
- [Review moderation](../review-moderation/spec.md)
- [Rating aggregates](../review-ratings/spec.md)
- [Appointment status changes](../../appointment/appointment-status-changes/spec.md)

### Technical details

- `appointment_id`: Unique: one review per appointment.
- `business_id, employee_id, user_id`: Derived from the appointment.
- `rating`: Integer 1–5.
- `text`: Optional, up to 2000 characters.
- `status`: `PUBLISHED` or `HIDDEN`; new reviews are published.

## Requirements

### Requirement: Review contract
The system SHALL define a review with appointment, business, employee, user, rating (integer 1–5), text, reply text, reply time and status. Text is optional and MUST be at most 2000 characters.

#### Scenario: Rating bounds
- **WHEN** the rating is 6 or 0
- **THEN** validation fails

### Requirement: One review per completed appointment
The system SHALL allow a review only from the user who booked, only after the appointment is `COMPLETED`, and at most once per appointment.

#### Scenario: Not completed
- **WHEN** a user reviews a `SCHEDULED` appointment
- **THEN** it is rejected

#### Scenario: Second review
- **WHEN** the same appointment is reviewed again
- **THEN** it is rejected as a conflict

#### Scenario: Someone else's appointment
- **WHEN** another user tries to review it
- **THEN** it is forbidden
