# employee-invites Specification

## Purpose

Defines how a team member is invited to join a business with their own account.

### Story

An owner or manager creates an invite for a team member and gets a link. SalonHub cannot send email yet, so they send the link to the person themselves. It is shown only once; a new link replaces the old one.

The person opens the link and sees the business and their role. Most invited people are new, so the page offers to create an account first, and to log in second. Then they confirm, and their account is linked to the employee record.

A new account gets the invited email, which the person cannot change while registering. An existing account may have another one. The link works for whoever has it, so the page shows which account will join. Invites are single-use, expire and can be revoked.

Related parts:

- [Employee creation](../../employee/employees/spec.md)
- [Employee editing and permissions](../../employee/employee-editing/spec.md)
- [User registration](../../user/users/spec.md)
- [Login](../../session/session-login/spec.md)

### Technical details

- `token`: Unguessable, single-use; only its hash is stored.
- `email`: Email of the employee when the invite was created. Shown to whoever has a valid link and used for a new account; not compared with an existing one.
- `employee_id`: The employee record to link.
- `status`: `PENDING`, `ACCEPTED`, `EXPIRED` or `REVOKED`.
- `expires_at`: Issue time plus 7 days.

## Requirements

### Requirement: Invites
The system SHALL let the `OWNER` and `MANAGER` invite an active employee who has an email and no account yet, with an unguessable token. A token MUST be single-use, expire after 7 days, and accepting it MUST link the signed-in user to the employee.

#### Scenario: Accept invite
- **WHEN** a signed-in user opens a valid invite and accepts it
- **THEN** the employee is linked to that user and the invite is `ACCEPTED`

#### Scenario: Reuse
- **WHEN** an accepted token is used again
- **THEN** it is rejected

#### Scenario: Expired
- **WHEN** the token is older than 7 days
- **THEN** the invite is `EXPIRED` and cannot be accepted

#### Scenario: Revoked
- **WHEN** a manager revokes a pending invite
- **THEN** it can no longer be accepted

### Requirement: Invite link
The system SHALL give the link of an invite to its creator once, when it is created, and MUST NOT be able to show it again. Until SalonHub can send email, the creator sends the link to the person.

#### Scenario: Link created
- **WHEN** a manager invites an employee with an email
- **THEN** the page shows a link with a copy button, the expiry date, and a note that the manager must send it

#### Scenario: Page opened later
- **WHEN** the manager reloads the page
- **THEN** it shows that an invite is pending and until when, without the link, and offers to create a new link or revoke it

### Requirement: Who can be invited
The system SHALL refuse an invite for an employee who already has an account, is inactive or has no email.

#### Scenario: Already joined
- **WHEN** the employee is linked to a user
- **THEN** the response is 409 with code `EMPLOYEE_HAS_ACCOUNT`, and the page says that the employee has joined

#### Scenario: Inactive
- **WHEN** the employee is inactive
- **THEN** the response is 409 with code `EMPLOYEE_INACTIVE`

#### Scenario: No email
- **WHEN** the employee has no email
- **THEN** the response is 422 with code `EMPLOYEE_EMAIL_REQUIRED`, and the page asks to add one first

### Requirement: One pending invite
The system SHALL keep at most one pending invite per employee. A new invite MUST make the previous link invalid.

#### Scenario: New link
- **WHEN** a manager creates a second invite for the same employee
- **THEN** only the second link can be accepted

#### Scenario: Two at the same moment
- **WHEN** two invites for one employee are created simultaneously
- **THEN** exactly one pending invite remains

### Requirement: Accept an invite once
The system SHALL link exactly one user per invite and refuse a user who already works in the business. A refused acceptance MUST NOT use up the invite.

#### Scenario: Two people at once
- **WHEN** two users accept the same link simultaneously
- **THEN** one is linked and the other gets 409 with code `INVITE_NOT_VALID`

#### Scenario: Already works there
- **WHEN** the owner opens the link they created and accepts it
- **THEN** the response is 409 with code `ALREADY_EMPLOYEE` and the invite stays pending

#### Scenario: Unknown token
- **WHEN** the token does not exist
- **THEN** the response is 404

#### Scenario: Deleted business
- **WHEN** the business was deleted after the invite was created
- **THEN** the invite cannot be accepted

### Requirement: Invite page
The web app SHALL show the business and the role behind a valid link, and link the account only after the person confirms it. To a person who is not signed in it MUST offer to create an account first and to log in second, because most invited people have no account yet. The page MUST show which account is signed in, and MUST NOT be indexed by search engines or pass its address to other sites.

#### Scenario: New person
- **WHEN** a person who is not signed in chooses to create an account
- **THEN** registration opens with the invited email, which cannot be changed, and after it the invite page opens again

#### Scenario: Link stops being valid before registration
- **WHEN** registration is opened from an invite that is expired, revoked, already used or unknown
- **THEN** the page says that the link is not valid instead of showing the form

#### Scenario: Person with an account
- **WHEN** a person who is not signed in chooses to log in
- **THEN** login opens, and after it the invite page opens again

#### Scenario: Language changed on the way
- **WHEN** a person changes the language on the login or registration page opened from an invite
- **THEN** the invite page still opens after signing in or registering

#### Scenario: Join
- **WHEN** a signed-in person confirms
- **THEN** the home page of the business opens

#### Scenario: Invalid link
- **WHEN** the link is expired, revoked, already used or unknown
- **THEN** the page says that it is not valid and advises asking the business for a new one
