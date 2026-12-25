# auth-identities Specification

## Purpose

Defines how a user links Google or Apple sign-in to their account.

### Story

A person can sign in with Google or Apple. The first time, an account is created or matched by verified email (the password is asked for when the owner of the account never proved that email); afterwards the provider account is remembered as an identity of that user.

One provider account belongs to exactly one SalonHub user.

Related parts:

- [Google and Apple login](../provider-login/spec.md)
- [User registration](../../user/users/spec.md)
- [Sessions and refresh tokens](../../session/sessions/spec.md)

### Technical details

- `id`: UUID.
- `user_id`: The owner of this identity.
- `provider`: `GOOGLE` or `APPLE`.
- `provider_subject`: The provider's stable user id.
- `email`: Email returned by the provider, informational.
- `created_at`: ISO 8601 UTC timestamp.

## Requirements

### Requirement: Third-party auth identities
The system SHALL link a user to zero or more auth identities, each with a provider and a provider subject id. The pair (provider, provider subject id) MUST be unique across all users.

#### Scenario: Link a Google identity
- **WHEN** a user signs in with Google subject `g-123`
- **THEN** one identity (`GOOGLE`, `g-123`) is associated with that user

#### Scenario: Identity already linked
- **WHEN** (`APPLE`, `a-9`) is already linked to user A and user B tries to link it
- **THEN** the operation is rejected as a conflict

#### Scenario: Unknown provider
- **WHEN** the provider is `FACEBOOK`
- **THEN** validation fails
