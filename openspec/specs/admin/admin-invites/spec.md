# admin-invites Specification

## Purpose

Defines how a person becomes an admin: the first one through a command on the server, all others through an invite from an admin.

### Story

A new SalonHub installation has no admin. Somebody with access to the server runs a command with an email and gets an invite link. They open it, sign in or register with that email, confirm, and are the first admin.

From then on an admin invites others in the panel. They enter an email and get a link, which they send themselves, because SalonHub cannot send email yet. The link is shown once. If it is lost, a new one replaces it.

The right to decide about all businesses is worth more than access to one salon, so the rules are stricter than for employees: the link is valid for 48 hours, and only for an account with the invited email.

Related parts:

- [Admins](../admins/spec.md)
- [Employee invites](../../employee-invite/employee-invites/spec.md)
- [User registration](../../user/users/spec.md)

### Technical details

- `email`: the email the invited account must have. Letter case does not matter.
- `token`: unguessable and single-use. Only its hash is stored.
- `status`: `PENDING`, `ACCEPTED`, `EXPIRED` or `REVOKED`.
- `expires_at`: 48 hours after creation.
- `created_by`: the admin who invited, or empty for the server command.
- `accepted_by`: the account that became an admin.

## Requirements

### Requirement: First admin
The system SHALL provide a server command that creates an admin invite for an email and prints its link. It MUST work whether or not admins exist, and MUST NOT be reachable over HTTP.

#### Scenario: New installation
- **WHEN** the command is run with an email and that person opens the link, signs in with this email and confirms
- **THEN** they are an admin

#### Scenario: All admins are gone
- **WHEN** no admin is left and the command is run again
- **THEN** its link works in the same way

#### Scenario: Invalid email
- **WHEN** the command is run without a valid email
- **THEN** it explains how to use it, fails with a non-zero exit code and creates nothing

### Requirement: Invite an admin
The system SHALL let an admin create an invite for an email. The link MUST be given once, at creation. At most one invite per email is pending, and a new one MUST make the previous link invalid.

#### Scenario: Link created
- **WHEN** an admin invites an email
- **THEN** the page shows the link with a copy button, until when it is valid, and a note that the admin must send it

#### Scenario: Page opened later
- **WHEN** the admin reloads the page
- **THEN** the pending invite is listed with its email and expiry, without the link

#### Scenario: New link
- **WHEN** the same email is invited again
- **THEN** only the second link can be accepted

#### Scenario: Already an admin
- **WHEN** the email belongs to an account that is an admin
- **THEN** the response is 409 with code `ALREADY_ADMIN`

### Requirement: Revoke an invite
The system SHALL let any admin revoke a pending invite.

#### Scenario: Revoked
- **WHEN** an admin revokes an invite and the person opens the link
- **THEN** the page says that the link is not valid

### Requirement: Accept an invite
The system SHALL make a signed-in user an admin when they accept a pending invite that has not expired and was issued for the email of their account. An invite MUST be used at most once.

#### Scenario: Accepted
- **WHEN** the user with the invited email accepts
- **THEN** they are an admin and the invite is `ACCEPTED`

#### Scenario: Another account
- **WHEN** a user with a different email, or without an email, accepts
- **THEN** the response is 409 with code `INVITE_OTHER_EMAIL`, they do not become an admin and the invite stays pending

#### Scenario: Not valid any more
- **WHEN** the invite is older than 48 hours, revoked or already accepted
- **THEN** the response is 409 with code `INVITE_NOT_VALID`

#### Scenario: Twice at the same moment
- **WHEN** the same invite is accepted by two simultaneous requests
- **THEN** exactly one of them succeeds

#### Scenario: Unknown token
- **WHEN** the token does not exist
- **THEN** the response is 404

### Requirement: Admin invite page
The web app SHALL show the invited person what they are accepting and with which account, and give the right only after they confirm. The page MUST NOT reveal the invited email, be indexed by search engines or pass its address to other sites.

#### Scenario: Visitor
- **WHEN** a person who is not signed in opens a valid link and chooses to continue
- **THEN** login opens, and after signing in or registering the invite page opens again

#### Scenario: Confirmed
- **WHEN** the person confirms
- **THEN** the admin panel opens

#### Scenario: Wrong account
- **WHEN** the server answers `INVITE_OTHER_EMAIL`
- **THEN** the page explains that the link is for a different email and that they must sign in with the address it was sent to

#### Scenario: Invalid link
- **WHEN** the link is expired, revoked, used or unknown
- **THEN** the page says that it is not valid and advises asking for a new one
