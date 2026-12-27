# Spec Delta

## MODIFIED Requirements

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
