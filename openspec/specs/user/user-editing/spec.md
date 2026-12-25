# user-editing Specification

## Purpose

Defines how a user changes their own profile data and which fields can change.

### Story

A signed-in user can change their name, avatar and language. Changing email or phone requires proof of ownership with a one-time code, so nobody can take over a contact they do not own.

Related parts:

- [User registration](../users/spec.md)
- [One-time passcodes](../../otp-code/otp-codes/spec.md)

### Technical details

- `name`: Can be changed freely.
- `avatar`: Replaces the previous `AVATAR` media (see media editing).
- `locale`: Can be changed to any supported locale and affects the language of future notifications.
- `email / phone`: Change requires a verified OTP sent to the new value; the old value stays active until then.
- `id, created_at`: Immutable.

## Requirements

### Requirement: Editable fields
The system SHALL allow a user to update only name, avatar and locale directly, and MUST reject changes to id, created_at and password_hash through the profile contract.

#### Scenario: Change locale
- **WHEN** a user switches locale from `en` to `ua`
- **THEN** later notifications to that user use Ukrainian

#### Scenario: Immutable field
- **WHEN** an update payload contains `id`
- **THEN** validation fails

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
