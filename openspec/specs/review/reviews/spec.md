# reviews Specification

## Purpose

Defines how a client leaves a review after a visit, and how anyone reads the reviews of a business.

### Story

The client can rate a visit from 1 to 5 stars and write a comment, from [My visits](../../appointment/client-visits/spec.md). It is possible once the visit is completed, or a day after it ended when the salon recorded no result. A visit can be reviewed once, only by the account that booked it online, and the review stays as written. People cannot review a business they work in.

Anyone can read the published reviews on the public page of the business, the newest first. A review of somebody who has deleted their account stays, without their name.

Related parts:

- [Review replies](../review-replies/spec.md)
- [Reviews page of a business](../review-listing/spec.md)
- [My visits](../../appointment/client-visits/spec.md)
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

### Requirement: One review per visit
The system SHALL allow a review only from the account that booked the visit online, once, when the visit is `COMPLETED`, or still `SCHEDULED` 24 hours after it ended. A review MUST NOT be edited or deleted by its author.

#### Scenario: Completed
- **WHEN** the client reviews a `COMPLETED` visit
- **THEN** the review is published and counts in the rating

#### Scenario: Ended without a result
- **WHEN** the visit is `SCHEDULED` and ended 25 hours ago
- **THEN** it can be reviewed

#### Scenario: Not completed
- **WHEN** the visit is `SCHEDULED` and ended 2 hours ago, or has not started
- **THEN** the response is 409 with code `APPOINTMENT_NOT_REVIEWABLE`

#### Scenario: Did not happen
- **WHEN** the visit is `CANCELLED` or `NO_SHOW`
- **THEN** the response is 409 with code `APPOINTMENT_NOT_REVIEWABLE`

#### Scenario: Marked as a no-show afterwards
- **WHEN** a reviewed visit that had no result is then marked `NO_SHOW`
- **THEN** the review stays

#### Scenario: Second review
- **WHEN** the same visit is reviewed again
- **THEN** it is rejected as a conflict

#### Scenario: Someone else's appointment
- **WHEN** another account, or the account of a client record that staff booked for, tries to review it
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

### Requirement: No reviews of one's own business
The system MUST NOT accept a review from a person who works in the reviewed business.

#### Scenario: Owner books at their own salon
- **WHEN** the owner reviews their completed visit
- **THEN** the response is 403, and My visits offers no review button for it

### Requirement: Write a review from My visits
The web app SHALL offer on each reviewable visit a form with five stars, chosen with pointer or keyboard, and an optional text of up to 2000 characters. After sending, the visit MUST show the review instead of the button.

#### Scenario: No stars
- **WHEN** the client sends the form without choosing stars
- **THEN** the form asks to choose and nothing is sent

#### Scenario: Sent
- **WHEN** the review is saved
- **THEN** the visit shows it, and a message confirms it

#### Scenario: Sending fails
- **WHEN** the request fails
- **THEN** an error is shown and the stars and text are kept

#### Scenario: Reviewed in another tab
- **WHEN** the server answers that the visit already has a review
- **THEN** the page says so and shows that review

#### Scenario: Hidden review
- **WHEN** an admin has hidden the client's review
- **THEN** the visit shows it marked as not published, without the reason
