# Spec Delta

## Purpose

Defines the user account, third-party sign-in identities, one-time codes and refresh-token sessions that every client (web, mobile, API) relies on to identify a person.

## ADDED Requirements

### Requirement: User account contract
The system SHALL define a user with id, email, phone, name, avatar, locale, and timestamps. Email and phone MUST each be unique when present, and at least one of them MUST be present. Phone MUST be E.164 and email MUST be stored lower-cased. Locale MUST be one of the supported locales (`en`, `ua`).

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

### Requirement: Password hash is never exposed
The system SHALL keep `password_hash` out of every read/response contract. Only the server-side persistence shape MAY contain it, and credential input MUST be a plain `password` of at least 8 characters that is never returned.

#### Scenario: Public user shape
- **WHEN** a user is serialized for a client
- **THEN** the result contains no `password_hash` or `password` field

#### Scenario: Short password
- **WHEN** a registration payload has a 5-character password
- **THEN** validation fails

### Requirement: Third-party auth identities
The system SHALL link a user to zero or more auth identities, each with a provider (`GOOGLE` or `APPLE`) and a provider subject id. The pair (provider, provider subject id) MUST be unique across all users.

#### Scenario: Link a Google identity
- **WHEN** a user signs in with Google subject `g-123`
- **THEN** one identity (`GOOGLE`, `g-123`) is associated with that user

#### Scenario: Identity already linked
- **WHEN** (`APPLE`, `a-9`) is already linked to user A and user B tries to link it
- **THEN** the operation is rejected as a conflict

### Requirement: One-time passcodes
The system SHALL issue OTP codes bound to a destination (phone or email) and a purpose. A code MUST be 6 digits, stored only as a hash, expire after 10 minutes, and be invalid after 5 failed attempts or after a successful use.

#### Scenario: Correct code
- **WHEN** the right code is submitted before expiry
- **THEN** it is accepted and marked consumed

#### Scenario: Expired code
- **WHEN** the right code is submitted after expiry
- **THEN** it is rejected

#### Scenario: Attempt limit
- **WHEN** 5 wrong codes were submitted for the same OTP
- **THEN** further attempts are rejected even with the right code

#### Scenario: Reuse
- **WHEN** an already consumed code is submitted again
- **THEN** it is rejected

### Requirement: Sessions and refresh tokens
The system SHALL represent a login as a session holding a hashed refresh token, device info, `created_at`, `expires_at` and an optional `revoked_at`. Refresh tokens MUST rotate on use, and presenting a revoked or already-rotated token MUST revoke the whole session.

#### Scenario: Refresh rotates the token
- **WHEN** a valid refresh token is exchanged
- **THEN** a new refresh token is issued and the old one stops working

#### Scenario: Reuse of a rotated token
- **WHEN** an already-rotated refresh token is presented
- **THEN** the session is revoked and the request is rejected

#### Scenario: Expired session
- **WHEN** a refresh token is presented after `expires_at`
- **THEN** it is rejected
