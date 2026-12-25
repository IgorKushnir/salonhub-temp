# user-editing Specification

## Purpose

Defines how a user changes their own profile data and which fields can change.

### Story

A signed-in user can change their first and last name, birthday, news subscription, avatar and language. Changing email or phone requires proof of ownership with a one-time code, so nobody can take over a contact they do not own. Until that verification is available, the profile page shows both read-only.

Related parts:

- [User registration](../users/spec.md)
- [User preview](../user-preview/spec.md)
- [User deletion](../user-deletion/spec.md)
- [One-time passcodes](../../otp-code/otp-codes/spec.md)

### Technical details

- `first_name / last_name`: Can be changed freely.
- `birthday`: Can be changed or cleared.
- `news_subscribed`: Can be switched on or off at any time.
- `avatar`: Replaces the previous `AVATAR` media (see media editing).
- `locale`: Can be changed to any supported locale and affects the language of future notifications.
- `email / phone`: Change requires a verified OTP sent to the new value; the old value stays active until then.
- `id, created_at`: Immutable.

## Requirements

### Requirement: Editable fields
The system SHALL allow a user to update only first name, last name, birthday, news subscription, avatar and locale directly, and MUST reject changes to id, created_at and password_hash through the profile contract.

#### Scenario: Change locale
- **WHEN** a user switches locale from `en` to `ua`
- **THEN** later notifications to that user use Ukrainian

#### Scenario: Immutable field
- **WHEN** an update payload contains `id`
- **THEN** validation fails

#### Scenario: Contact in a profile update
- **WHEN** an update payload contains `email` or `phone`
- **THEN** validation fails and nothing changes

#### Scenario: Clear the birthday
- **WHEN** a user sets the birthday to empty
- **THEN** the stored birthday is removed

#### Scenario: Partial update
- **WHEN** a user sends only `first_name`
- **THEN** the other fields keep their values and the response is the full updated profile

#### Scenario: Someone else's avatar
- **WHEN** a user sets `avatar` to an image that is not their own avatar
- **THEN** the update is rejected

### Requirement: Contact change needs verification
The system SHALL change a user email or phone only after the new value is confirmed with a valid OTP, and MUST keep uniqueness of the new value.

#### Scenario: Verified change
- **WHEN** a user submits a new phone with the correct OTP
- **THEN** the phone is replaced

#### Scenario: Unverified change
- **WHEN** a user submits a new email without a valid OTP
- **THEN** the change is rejected

#### Scenario: Taken value
- **WHEN** the new phone already belongs to another user
- **THEN** the change is rejected as a conflict

### Requirement: Editing on the profile page
The web app SHALL let a signed-in user edit first name, last name, birthday, news subscription and language on the profile page. Email and phone MUST be shown read-only until contact verification is available.

#### Scenario: Save changes
- **WHEN** the user changes the first name and saves
- **THEN** the page confirms it, and the new name is still shown after a reload

#### Scenario: Read-only contacts
- **WHEN** the profile page is shown
- **THEN** email and phone cannot be edited and a hint says that changing them is not available yet

#### Scenario: Failed save
- **WHEN** the request fails
- **THEN** an error is shown and the entered values stay in the form
