# client-visits Specification

## Purpose

Defines the page where a signed-in client sees the visits they booked and what happened to them.

### Story

A client who booked while signed in opens "My visits" from the top of any page or from the booking confirmation. Upcoming visits come first; past ones are on a second tab. Each visit says where, when, what and with whom.

From a past visit the client can [leave a review](../../review/reviews/spec.md). A visit that was reviewed shows the review and, when there is one, the [reply of the business](../../review/review-replies/spec.md). Changes to a visit are still arranged with the salon.

Related parts:

- [Booking page](../online-booking/spec.md)
- [Appointment status changes](../appointment-status-changes/spec.md)

### Technical details

Address: `/en/visits` and `/ua/vizyty`.

Each visit shows:

- `Business`: name and address; the name links to the public page while the business is published.
- `Date and time`: in the time zone of the business.
- `Procedure`: its name.
- `Employee`: first and last name.
- `Price`: as copied at booking.
- `Status`: upcoming, completed, cancelled or missed; a visit that ended without a result has no status text.
- `Review`: the button to write one, or the review with its reply.

Which visits are listed:

- `Booker`: only visits the account itself booked online while signed in.
- `Upcoming`: scheduled and not yet ended, the nearest first.
- `Past`: all others, the latest first.

## Requirements

### Requirement: Own visits only
The system SHALL give a signed-in user the visits they booked online with their account, with pagination, and no others. A visit MUST NOT appear because a phone or an email matches.

#### Scenario: Booked while signed in
- **WHEN** a client books online and opens their visits
- **THEN** the visit is listed

#### Scenario: Entered by staff
- **WHEN** staff create a visit for a client record linked to the account
- **THEN** it is not listed

#### Scenario: Guest booking with the same phone
- **WHEN** a guest booked with the phone of the account
- **THEN** the visit is not listed

#### Scenario: Not signed in
- **WHEN** visits are requested without a session
- **THEN** the response is 401

### Requirement: Nothing internal in a visit
The system MUST NOT return the client record, the comment, the buffer or the creator of a visit to the client, or any contact of the employee.

#### Scenario: Visit with a staff comment
- **WHEN** staff added a comment to the visit
- **THEN** the client does not receive it

### Requirement: My visits page
The web app SHALL offer a signed-in client a page in English and Ukrainian with their upcoming and past visits, linked from the site header and the booking confirmation. It MUST NOT be indexed by search engines.

#### Scenario: Visitor
- **WHEN** a person who is not signed in opens the page
- **THEN** login opens, and after signing in the page opens

#### Scenario: No visits
- **WHEN** the client has booked nothing
- **THEN** the page says so and links to the search for salons

#### Scenario: More visits
- **WHEN** there are more visits than one page holds
- **THEN** the client can load the next ones

#### Scenario: Loading fails
- **WHEN** the visits cannot be loaded
- **THEN** an error with a way to try again is shown, not "no visits"

#### Scenario: Business no longer public
- **WHEN** the business of a visit is hidden or deleted
- **THEN** the visit is listed with the name of the business without a link
