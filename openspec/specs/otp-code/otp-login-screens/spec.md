# otp-login-screens Specification

## Purpose

Defines the login-by-phone screens for people who booked without an account. The screens exist now; sending and checking codes comes later.

### Story

A person who booked without an account has no password. From the login page they choose to sign in by phone number, enter the number they gave when booking, and then the 6-digit code from an SMS.

For now only the screens exist. No code is sent and nobody is signed in, and the screens say so openly.

Related parts:

- [Login](../../session/session-login/spec.md)
- [One-time passcodes](../otp-codes/spec.md)
- [Client records](../../client/clients/spec.md)

### Technical details

- `Phone step`: Ukrainian phone number with a mask, and a "Get code" button.
- `Code step`: Six digits, the entered number with a way to change it, and "Send again" (inactive).

## Requirements

### Requirement: Phone step
The web app SHALL offer a login-by-phone page in English and Ukrainian that accepts a complete phone number and then shows the code step.

#### Scenario: Incomplete number
- **WHEN** the person presses "Get code" with an incomplete number
- **THEN** the phone field shows an error and the step does not change

#### Scenario: Complete number
- **WHEN** the number is complete
- **THEN** the code step shows that number

### Requirement: Code step
The web app SHALL accept exactly six digits, typed or pasted at once, and let the person go back to change the number.

#### Scenario: Paste a code
- **WHEN** the person pastes `123456`
- **THEN** all six positions are filled

#### Scenario: Change the number
- **WHEN** the person chooses to change the number
- **THEN** the phone step opens with the number still filled in

### Requirement: Honest unavailable state
The web app SHALL tell the person that login by phone is not available yet, and MUST NOT send a request, claim that a code was sent, or sign anyone in.

#### Scenario: Notice
- **WHEN** either step is shown
- **THEN** a visible notice says that login by phone is coming soon

#### Scenario: Submit a code
- **WHEN** the person submits six digits
- **THEN** no request is sent, they stay signed out, and the page says the method is not available yet
