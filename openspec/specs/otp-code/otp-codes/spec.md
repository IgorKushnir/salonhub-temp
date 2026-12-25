# otp-codes Specification

## Purpose

Defines how one-time codes are issued and verified for sign-in and contact verification.

### Story

To sign in with a phone or confirm a new contact, the user asks for a code. A 6-digit code is sent, and the user enters it. A code works once, for a short time, and only a few attempts are allowed.

Related parts:

- [User profile editing](../../user/user-editing/spec.md)
- [Sessions and refresh tokens](../../session/sessions/spec.md)

### Technical details

- `destination`: Phone (E.164) or email the code was sent to.
- `purpose`: `LOGIN` or `VERIFY_CONTACT`.
- `code_hash`: Hash of the 6-digit code; the code itself is never stored.
- `expires_at`: Issue time plus 10 minutes.
- `attempts`: Failed attempts so far; the limit is 5.
- `consumed_at`: Set when the code was used successfully.

## Requirements

### Requirement: One-time passcodes
The system SHALL issue OTP codes bound to a destination and a purpose. A code MUST be 6 digits, stored only as a hash, expire after 10 minutes, and be invalid after 5 failed attempts or after a successful use.

#### Scenario: Correct code
- **WHEN** the right code is submitted before expiry
- **THEN** it is accepted and marked consumed

#### Scenario: Expired code
- **WHEN** the right code is submitted after expiry
- **THEN** it is rejected

#### Scenario: Attempt limit
- **WHEN** 5 wrong codes were submitted for the same OTP
- **THEN** further attempts are rejected even with the right code

#### Scenario: Reuse
- **WHEN** an already consumed code is submitted again
- **THEN** it is rejected
