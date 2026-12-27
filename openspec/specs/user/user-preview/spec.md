# user-preview Specification

## Purpose

Defines which user data is visible to whom, in particular that secrets are never exposed.

### Story

A signed-in user sees their own full profile on the profile page. Businesses see only the name (and avatar) of a client who booked with them, unless the user also shared contact details through a booking.

An admin of SalonHub also sees in their own profile data that they are one. Nobody else learns it from a profile.

Related parts:

- [User registration](../users/spec.md)
- [User profile editing](../user-editing/spec.md)
- [User deletion](../user-deletion/spec.md)
- [Admins](../../admin/admins/spec.md)
- [Client details](../../client/client-preview/spec.md)

### Technical details

- `Private view`: id, email, phone, first name, last name, birthday, news subscription, avatar, locale, `is_admin`, timestamps; returned only to the user themself.
- `Public view`: id, first name, last name, avatar; safe to show to other users, for example on reviews.
- `Server-only record`: Adds `password_hash`; never part of any client-facing shape.

## Requirements

### Requirement: No secrets in user views
The system SHALL keep `password_hash`, OTP hashes and refresh-token hashes out of every client-facing contract.

#### Scenario: Private view
- **WHEN** a user is serialized for themself
- **THEN** the result contains no `password_hash` or `password`

#### Scenario: Public view
- **WHEN** a user is serialized for another user
- **THEN** only id, first name, last name and avatar are present

### Requirement: Own profile
The system SHALL return the private view of a user only to that user, and MUST NOT offer a way to read or list other people's private profiles.

#### Scenario: Read own profile
- **WHEN** a signed-in user requests their profile
- **THEN** the response has exactly the private-view fields of that user

#### Scenario: Not signed in
- **WHEN** the profile is requested without a valid access token
- **THEN** the response is 401 with code `UNAUTHORIZED`

### Requirement: Profile page
The web app SHALL show the signed-in user their profile on a page that search engines do not index, and MUST send anyone who is not signed in to login and back afterwards.

#### Scenario: Open the profile
- **WHEN** a signed-in user opens the profile page
- **THEN** it shows their name, birthday, email, phone, language and news subscription

#### Scenario: Visitor
- **WHEN** a visitor opens the profile page
- **THEN** they are sent to login, and after signing in they see the profile page

#### Scenario: Header
- **WHEN** a page is shown
- **THEN** the header links to the profile for a signed-in user and to login for a visitor

### Requirement: Admin mark in the own profile
The system SHALL tell a signed-in user in their private view whether they are an admin, and MUST NOT include this in the public view.

#### Scenario: Admin
- **WHEN** an admin requests their profile
- **THEN** `is_admin` is true

#### Scenario: Seen by others
- **WHEN** an admin has written a review and it is shown publicly
- **THEN** nothing tells that its author is an admin
