# provider-login Specification

## Purpose

Defines how a person signs in with Google or Apple and how the provider account is matched to a SalonHub account safely.

### Story

A person presses the Google or Apple button and confirms in the provider's window. If this provider account is already known, they are signed in. If it is new and nobody uses its email, an account is created from the provider's data.

If the email already belongs to a SalonHub account, it depends on whether that account has proven the email. A proven email connects at once. An unproven one asks for the account's password first. Otherwise somebody could register with another person's email in advance, wait for them to sign in with Google, and keep access with the password they chose.

Emails given at registration are not verified yet, so for now they count as unproven. Signing in with a provider proves the email.

Related parts:

- [Auth identities](../auth-identities/spec.md)
- [Login](../../session/session-login/spec.md)
- [User registration](../../user/users/spec.md)

### Technical details

- `provider`: `GOOGLE` or `APPLE`.
- `id_token`: The signed token the provider gives to the browser.
- `first_name, last_name`: Optional. Apple gives the name only to the browser, and only the first time.
- `locale`: Language for a new account.
- `password`: Only to confirm connecting to an existing account.
- `Result`: The private profile and a token pair, the same as after login.

## Requirements

### Requirement: Provider token check
The system SHALL accept a provider token only when its signature, issuer, audience and expiry are valid for SalonHub. Identity data MUST come from the verified token, except the name.

#### Scenario: Token for another app
- **WHEN** a genuine Google token was issued for a different application
- **THEN** the response is 401 with code `INVALID_PROVIDER_TOKEN`

#### Scenario: Expired or altered token
- **WHEN** the token is expired or its signature does not match
- **THEN** the response is 401 with code `INVALID_PROVIDER_TOKEN`

### Requirement: Known provider account
The system SHALL sign in the linked user when the provider account is already known, even if the email at the provider has changed.

#### Scenario: Second sign-in
- **WHEN** a person signs in again with the same Google account
- **THEN** a session starts for the same user and no account or identity is created

### Requirement: First sign-in creates an account
The system SHALL create an account with a linked identity when neither the provider account nor its email is known. The email MUST be verified by the provider. When no first name is given, the part of the email before `@` is used.

#### Scenario: New person
- **WHEN** a person with an unknown email signs in with Google
- **THEN** an account with that email, the Google name and no password is created, and they are signed in

#### Scenario: No verified email
- **WHEN** the provider gives no email or an unverified one and the identity is not known
- **THEN** the response is 422 with code `PROVIDER_EMAIL_REQUIRED` and no account is created

#### Scenario: Apple hidden email
- **WHEN** a person chooses to hide their email at Apple
- **THEN** the account is created with the relay address

#### Scenario: Double request
- **WHEN** the same first sign-in arrives twice at once
- **THEN** one account exists and both requests sign in to it

### Requirement: Connecting to an existing account
The system SHALL connect a new provider account to the user with the same email. When that user's email is not proven, it MUST ask for the account's password first and change nothing until the password is right.

#### Scenario: Proven email
- **WHEN** a user who joined with Google signs in with an Apple account that has the same email
- **THEN** the Apple account is linked to the same user and they are signed in

#### Scenario: Unproven email
- **WHEN** the email belongs to an account registered with a password and no password is sent
- **THEN** the response is 409 with code `ACCOUNT_LINK_REQUIRED` and nothing is linked

#### Scenario: Confirmed with the password
- **WHEN** the request is repeated with the right password
- **THEN** the provider account is linked, the email counts as proven, and the person is signed in

#### Scenario: Wrong password
- **WHEN** the request is repeated with a wrong password
- **THEN** the response is 401 with code `INVALID_CREDENTIALS` and nothing is linked

### Requirement: Provider buttons
The web app SHALL show Google and Apple buttons on the login and registration pages, and only for providers that are configured. Closing the provider's window MUST NOT show an error.

#### Scenario: Window closed
- **WHEN** the person closes the provider's window
- **THEN** the page stays as it was

#### Scenario: Password needed
- **WHEN** the server answers `ACCOUNT_LINK_REQUIRED`
- **THEN** a dialog explains that the email already has an account and asks for its password, without repeating the provider's window

#### Scenario: Provider not configured
- **WHEN** a provider has no client ID in the environment
- **THEN** its button is hidden, and the API answers 503 with code `PROVIDER_NOT_CONFIGURED`
