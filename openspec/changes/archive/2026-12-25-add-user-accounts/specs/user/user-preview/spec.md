# Spec Delta

## MODIFIED Requirements

### Requirement: No secrets in user views
The system SHALL keep `password_hash`, OTP hashes and refresh-token hashes out of every client-facing contract.

#### Scenario: Private view
- **WHEN** a user is serialized for themself
- **THEN** the result contains no `password_hash` or `password`

#### Scenario: Public view
- **WHEN** a user is serialized for another user
- **THEN** only id, first name, last name and avatar are present

## ADDED Requirements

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
