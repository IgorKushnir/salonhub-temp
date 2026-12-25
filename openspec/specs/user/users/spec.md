# users Specification

## Purpose

Defines how a person gets a SalonHub account and what a user record contains, so web, mobile and the API agree on identity data.

### Story

A person registers with an email or a phone number (or later links Google/Apple). They choose a name and a language. After registration they can book appointments, or own and manage businesses.

Registration needs at least one way to contact the person, because notifications and sign-in depend on it. Passwords are never stored or returned in plain form.

Related parts:

- [User profile editing](../user-editing/spec.md)
- [User preview](../user-preview/spec.md)
- [Auth identities](../../auth-identity/auth-identities/spec.md)
- [One-time passcodes](../../otp-code/otp-codes/spec.md)

### Technical details

- `id`: UUID of the user.
- `email`: Optional, stored lower-cased, unique when present.
- `phone`: Optional, E.164 format (for example `+380501234567`), unique when present.
- `name`: Display name, required.
- `avatar`: Optional reference to a media item of kind `AVATAR`.
- `locale`: Preferred language: `en` or `ua`; defaults to `en`.
- `password`: Input only, at least 8 characters; stored server-side as `password_hash` (argon2id) and never returned.
- `created_at / updated_at`: ISO 8601 UTC timestamps.

## Requirements

### Requirement: User account contract
The system SHALL define a user with id, email, phone, name, avatar, locale and timestamps. Email and phone MUST each be unique when present, and at least one of them MUST be present. Phone MUST be E.164, email MUST be stored lower-cased, and locale MUST be a supported locale.

#### Scenario: Valid user input
- **WHEN** a create-user payload has a valid email, name and locale `ua`
- **THEN** it passes validation and the inferred type exposes the same fields

#### Scenario: Missing contact method
- **WHEN** a create-user payload has neither email nor phone
- **THEN** validation fails with an error naming both fields

#### Scenario: Malformed phone
- **WHEN** the phone is `0501234567` (not E.164)
- **THEN** validation fails

#### Scenario: Unsupported locale
- **WHEN** the locale is `de`
- **THEN** validation fails

#### Scenario: Duplicate email
- **WHEN** a user registers with an email that differs only by letter case from an existing one
- **THEN** the operation is rejected as a conflict

### Requirement: Password input rules
The system SHALL accept credentials as a plain `password` of at least 8 characters on registration and MUST store only its hash.

#### Scenario: Short password
- **WHEN** a registration payload has a 5-character password
- **THEN** validation fails

#### Scenario: Stored hash
- **WHEN** a user is registered with a valid password
- **THEN** only `password_hash` is persisted and it differs from the password
