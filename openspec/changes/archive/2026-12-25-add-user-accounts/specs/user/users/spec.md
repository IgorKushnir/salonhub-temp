# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
