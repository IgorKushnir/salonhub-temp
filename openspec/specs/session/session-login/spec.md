# session-login Specification

## Purpose

Defines how a registered person signs in with email and password, and what the login page offers.

### Story

A registered person enters their email and password and is signed in. If something is wrong, the answer does not say whether the email or the password was the problem, so nobody can use login to find out who has an account.

The login page is also the entry to the other ways in: Google, Apple, a code sent to the phone, and registration. After signing in, the person returns to the page they came from.

Related parts:

- [Sessions and refresh tokens](../sessions/spec.md)
- [Logout](../session-logout/spec.md)
- [User registration](../../user/users/spec.md)
- [Google and Apple login](../../auth-identity/provider-login/spec.md)
- [SMS-code login screens](../../otp-code/otp-login-screens/spec.md)

### Technical details

- `email`: The account's email; letter case does not matter.
- `password`: The account's password.
- `redirect`: Optional page of this site to open after sign-in.
- `Result`: The private profile and a token pair, the same as after registration.

## Requirements

### Requirement: Email and password login
The system SHALL start a new session when the email and password match an account. Sessions on other devices MUST stay active.

#### Scenario: Correct credentials
- **WHEN** a person submits the right email, in any letter case, and password
- **THEN** the response has their private profile and a token pair

#### Scenario: Second device
- **WHEN** a person signs in on a second device
- **THEN** the first device stays signed in

### Requirement: Login failures reveal nothing
The system SHALL give the same answer, 401 with code `INVALID_CREDENTIALS`, for an unknown email, a wrong password and an account without a password, and MUST do comparable work in each case.

#### Scenario: Wrong password
- **WHEN** the password is wrong
- **THEN** the response is 401 with code `INVALID_CREDENTIALS`

#### Scenario: Unknown email
- **WHEN** no account has the email
- **THEN** the response is identical to the one for a wrong password

### Requirement: Limited attempts
The system SHALL limit registration and sign-in requests to 10 per minute per IP address for each endpoint, and answer 429 with code `TOO_MANY_REQUESTS` above that.

#### Scenario: Too many logins
- **WHEN** an address sends an 11th login request within a minute
- **THEN** the response is 429 and the credentials are not checked

### Requirement: Login page
The web app SHALL offer a login page in English and Ukrainian with email, password with a show/hide button, a link to registration, Google and Apple buttons, and a separate section for people who booked without an account that leads to login by phone number.

#### Scenario: Wrong credentials on the page
- **WHEN** the server answers `INVALID_CREDENTIALS`
- **THEN** one translated error toast is shown, the form has no error line and the email stays filled in

#### Scenario: Provider sign-in fails
- **WHEN** a person presses the Google or Apple button and signing in does not work
- **THEN** a translated error toast is shown

#### Scenario: Google button cannot be loaded
- **WHEN** the Google script cannot be loaded as the page opens
- **THEN** a translated message is shown in the page and no toast appears

#### Scenario: Show the password
- **WHEN** the user presses the show button
- **THEN** the password becomes readable, and pressing again hides it

#### Scenario: Already signed in
- **WHEN** a signed-in user opens the login or registration page
- **THEN** they are taken to the redirect page or the home page

### Requirement: Safe return after sign-in
The web app SHALL return the person to the `redirect` page after any way of signing in or registering, and MUST ignore a value that leads to another site.

#### Scenario: Internal page
- **WHEN** a visitor sent from the profile page signs in
- **THEN** the profile page opens

#### Scenario: Foreign address
- **WHEN** `redirect` is `https://evil.example` or `//evil.example`
- **THEN** the home page opens after sign-in
