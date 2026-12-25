# Spec Delta

## ADDED Requirements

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
