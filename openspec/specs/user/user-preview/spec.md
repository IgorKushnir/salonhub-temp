# user-preview Specification

## Purpose

Defines which user data is visible to whom, in particular that secrets are never exposed.

### Story

A signed-in user sees their own full profile. Businesses see only the name (and avatar) of a client who booked with them, unless the user also shared contact details through a booking.

Related parts:

- [User registration](../users/spec.md)
- [Client details](../../client/client-preview/spec.md)

### Technical details

- `Private view`: id, email, phone, name, avatar, locale, timestamps; returned only to the user themself.
- `Public view`: id, name, avatar; safe to show to other users, for example on reviews.
- `Server-only record`: Adds `password_hash`; never part of any client-facing shape.

## Requirements

### Requirement: No secrets in user views
The system SHALL keep `password_hash`, OTP hashes and refresh-token hashes out of every client-facing contract.

#### Scenario: Private view
- **WHEN** a user is serialized for themself
- **THEN** the result contains no `password_hash` or `password`

#### Scenario: Public view
- **WHEN** a user is serialized for another user
- **THEN** only id, name and avatar are present
