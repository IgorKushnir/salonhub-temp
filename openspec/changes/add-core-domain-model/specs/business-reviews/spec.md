# Spec Delta

## Purpose

Defines reviews that clients leave after a completed appointment, the business reply, and moderation of review visibility.

## ADDED Requirements

### Requirement: Review contract
The system SHALL define a review with appointment, business, employee, user, rating (integer 1–5), text, reply text, reply time and status (`PUBLISHED`, `HIDDEN`). Text is optional and MUST be at most 2000 characters.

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

### Requirement: Business reply
The system SHALL let the business owner or a manager post one reply per review, stored with its time. The reply MUST be editable but not deletable by the author's staff after 30 days.

#### Scenario: Reply
- **WHEN** a manager replies
- **THEN** `reply_text` and `replied_at` are set

### Requirement: Aggregates
The system SHALL keep the business `rating_avg` and `reviews_count` in step with `PUBLISHED` reviews whenever one is created, hidden or restored.

#### Scenario: New review
- **WHEN** a 5-star review is added to a business with one 3-star review
- **THEN** `rating_avg` is 4.0 and `reviews_count` is 2

### Requirement: Moderation visibility
The system SHALL show only `PUBLISHED` reviews publicly. Admins MAY hide a review with a reason.

#### Scenario: Hidden review
- **WHEN** an admin hides a review
- **THEN** it disappears from public lists and aggregates
