# sessions Specification

## Purpose

Defines a login session and how its refresh token is rotated and revoked.

### Story

After signing in, the client holds a short-lived access token and a long-lived refresh token. Each time the access token expires, the client trades the refresh token for a new pair.

If an old refresh token is used again, someone may have stolen it, so the whole session is closed.

Related parts:

- [One-time passcodes](../../otp-code/otp-codes/spec.md)
- [Auth identities](../../auth-identity/auth-identities/spec.md)

### Technical details

- `id`: UUID of the session.
- `user_id`: The signed-in user.
- `refresh_token_hash`: Hash of the current refresh token; the token is never stored.
- `device`: Free-text device info (platform, app version) for the user's device list.
- `created_at / expires_at`: Session start and hard expiry.
- `revoked_at`: Set when the session is closed.

## Requirements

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
