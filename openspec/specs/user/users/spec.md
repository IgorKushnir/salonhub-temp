# users Specification

## Purpose

Defines how a person gets a SalonHub account and what a user record contains, so web, mobile and the API agree on identity data.

### Story

A person registers with an email or a phone number (or later links Google/Apple). They give their first and last name and choose a language; birthday and news are optional. After registration they can book appointments, or own and manage businesses.

Registration needs at least one way to contact the person, because notifications and sign-in depend on it. Passwords are never stored or returned in plain form.

The registration page asks for both email and phone and signs the person in at once. A deleted account may stay without personal data when the history of a business refers to it.

Related parts:

- [User profile editing](../user-editing/spec.md)
- [User preview](../user-preview/spec.md)
- [User deletion](../user-deletion/spec.md)
- [Login](../../session/session-login/spec.md)
- [Google and Apple login](../../auth-identity/provider-login/spec.md)
- [Auth identities](../../auth-identity/auth-identities/spec.md)
- [One-time passcodes](../../otp-code/otp-codes/spec.md)

### Technical details

- `id`: UUID of the user.
- `email`: Optional, stored lower-cased, unique when present.
- `phone`: Optional, E.164 format (for example `+380501234567`), unique when present.
- `first_name`: Required, up to 80 characters.
- `last_name`: Required at registration; empty when Google or Apple returns none.
- `birthday`: Optional date, not in the future and not before 1900-01-01.
- `news_subscribed`: Consent to news and offers; off by default.
- `avatar`: Optional reference to a media item of kind `AVATAR`.
- `locale`: Preferred language: `en` or `ua`; defaults to `en`.
- `password`: Input only, 8 to 128 characters; stored server-side as `password_hash` (argon2id) and never returned.
- `created_at / updated_at`: ISO 8601 UTC timestamps.

## Requirements

### Requirement: User account contract
The system SHALL define a user with id, email, phone, first name, last name, birthday, news subscription, avatar, locale and timestamps. Email and phone MUST each be unique when present, and at least one of them MUST be present unless the account was deleted. Phone MUST be E.164, email MUST be stored lower-cased, and locale MUST be a supported locale.

#### Scenario: Valid user input
- **WHEN** a create-user payload has a valid email, first name and locale `ua`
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

#### Scenario: Provider gives no last name
- **WHEN** an account is created by Google or Apple sign-in and the provider returns no last name
- **THEN** the account is created with an empty last name, which the user can fill in later

### Requirement: Password input rules
The system SHALL accept credentials as a plain `password` of at least 8 characters on registration and MUST store only its hash.

#### Scenario: Short password
- **WHEN** a registration payload has a 5-character password
- **THEN** validation fails

#### Scenario: Stored hash
- **WHEN** a user is registered with a valid password
- **THEN** only `password_hash` is persisted and it differs from the password

### Requirement: Registration
The system SHALL let anyone register with these fields, create the account and sign the person in at once:

- `first_name`, `last_name`: required, up to 80 characters each.
- `birthday`: optional date, not in the future and not before 1900-01-01.
- `phone`, `email`: both required.
- `news_subscribed`: optional consent to news and offers, off by default.
- `password`: 8 to 128 characters.
- `locale`: the language of the page.

#### Scenario: Successful registration
- **WHEN** a person submits valid data
- **THEN** the response is 201 with their private profile and a token pair, and contains no password or hash

#### Scenario: Missing phone
- **WHEN** the phone is absent
- **THEN** the response is 400 and names `phone`

#### Scenario: Birthday in the future
- **WHEN** the birthday is tomorrow
- **THEN** the response is 400 and names `birthday`

#### Scenario: Consent not given
- **WHEN** `news_subscribed` is absent
- **THEN** the account is created with the subscription off

### Requirement: Taken contacts are named
The system SHALL reject registration with a taken email or phone as a conflict that says which of the two is taken, also when two people register at the same moment.

#### Scenario: Taken email
- **WHEN** the email belongs to another account
- **THEN** the response is 409 with code `EMAIL_TAKEN` and no account is created

#### Scenario: Taken phone
- **WHEN** the phone belongs to another account
- **THEN** the response is 409 with code `PHONE_TAKEN` and no account is created

#### Scenario: Simultaneous registration
- **WHEN** two requests with the same email arrive at once
- **THEN** exactly one account is created and the other request gets `EMAIL_TAKEN`

### Requirement: Registration page
The web app SHALL offer a registration page in English and Ukrainian with the registration fields and a repeat-password field, a link to login, and errors shown next to the field they belong to. After registration the person MUST be signed in and taken to the page they came from, or to the home page.

#### Scenario: Passwords differ
- **WHEN** the repeated password differs from the password
- **THEN** an error appears at the repeat field and no request is sent

#### Scenario: Taken email on the page
- **WHEN** the server answers `EMAIL_TAKEN`
- **THEN** the email field shows a translated error and the other values stay filled in

#### Scenario: No link to another platform
- **WHEN** the page is shown
- **THEN** it does not mention signing in with a Makeup account
