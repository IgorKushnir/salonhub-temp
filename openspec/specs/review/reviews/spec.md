# reviews Specification

## Purpose

Defines how a client leaves a review after a visit, and how anyone reads the reviews of a business.

### Story

After an appointment is completed, the client can rate it from 1 to 5 stars and write a comment. A visit can be reviewed once, and only by the person who booked it.

Anyone can read the published reviews on the public page of the business, the newest first. A review of somebody who has deleted their account stays, without their name.

Related parts:

- [Review replies](../review-replies/spec.md)
- [Review moderation](../review-moderation/spec.md)
- [Rating aggregates](../review-ratings/spec.md)
- [Public business page](../../business/business-preview/spec.md)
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

### Requirement: Public list of reviews
The system SHALL let anyone read the published reviews of a published business, newest first and with pagination: rating, text, date, author, employee and the reply. Hidden reviews, moderation reasons and the visit MUST NOT be returned.

#### Scenario: Hidden review
- **WHEN** a business has one published and one hidden review
- **THEN** only the published one is returned

#### Scenario: Employee who left
- **WHEN** the reviewed employee has been deleted since
- **THEN** the review still shows their name

#### Scenario: Business not public
- **WHEN** the business is hidden
- **THEN** the response is 404

### Requirement: Reviews on the public page
The web app SHALL show the average rating, the number of reviews and the latest ten reviews on the public page of the business, and load more on request.

#### Scenario: More reviews
- **WHEN** a business has 25 reviews and the client asks for more
- **THEN** the next ten are added below the first ten

#### Scenario: Review without text
- **WHEN** a review has only a rating
- **THEN** it is shown with author, date and stars

#### Scenario: Deleted author
- **WHEN** the author has deleted their account
- **THEN** the author is shown as "Deleted user" in the language of the page

#### Scenario: Loading more fails
- **WHEN** the next reviews cannot be loaded
- **THEN** an error with a way to try again is shown and the loaded reviews stay
