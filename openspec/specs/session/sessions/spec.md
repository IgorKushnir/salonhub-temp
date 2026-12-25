# sessions Specification

## Purpose

Defines a login session and how its refresh token is rotated and revoked.

### Story

After signing in, the client holds a short-lived access token and a long-lived refresh token. Each time the access token expires, the client trades the refresh token for a new pair.

If an old refresh token is used again, someone may have stolen it, so the whole session is closed.

A session ends 30 days after sign-in at the latest. The web app renews tokens by itself, so the person does not notice it.

Related parts:

- [Login](../session-login/spec.md)
- [Logout](../session-logout/spec.md)
- [One-time passcodes](../../otp-code/otp-codes/spec.md)
- [Auth identities](../../auth-identity/auth-identities/spec.md)

### Technical details

- `id`: UUID of the session.
- `user_id`: The signed-in user.
- `refresh_token_hash`: Hash of the current refresh token; the token is never stored.
- `device`: Free-text device info (platform, app version) for the user's device list.
- `created_at / expires_at`: Session start and hard expiry, 30 days later.
- `Access token`: Valid for at most 15 minutes and only while its session is live.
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

### Requirement: Requests are authorized by a live session
The system SHALL accept an access token only while it is unexpired, for at most 15 minutes after issue, and while its session is neither revoked nor expired. Any other request to a protected endpoint MUST get 401 with code `UNAUTHORIZED`.

#### Scenario: Valid token
- **WHEN** a request carries an unexpired access token of a live session
- **THEN** it is handled on behalf of that session's user

#### Scenario: Revoked session
- **WHEN** the session was revoked but the access token has not expired yet
- **THEN** the response is 401

#### Scenario: Forged token
- **WHEN** the token's signature is not valid
- **THEN** the response is 401

### Requirement: Session lifetime
The system SHALL end a session 30 days after sign-in. Refreshing tokens MUST NOT extend it.

#### Scenario: Refresh keeps the end date
- **WHEN** tokens are refreshed on day 10
- **THEN** the session still ends 30 days after sign-in

### Requirement: Uninterrupted sign-in on the web
The web app SHALL renew an expired access token by itself and repeat the failed request once. Parallel requests and open tabs MUST share one renewal, so that they do not look like token reuse.

#### Scenario: Expired access token
- **WHEN** a signed-in user opens the profile page after the access token expired
- **THEN** the page loads without asking them to sign in

#### Scenario: Parallel requests
- **WHEN** several requests get 401 at the same time
- **THEN** exactly one refresh is sent and all of them are repeated

#### Scenario: Session is over
- **WHEN** the refresh is rejected
- **THEN** the stored tokens are cleared and a protected page sends the user to login

#### Scenario: Server unreachable
- **WHEN** the refresh fails because of the network
- **THEN** the stored tokens are kept
