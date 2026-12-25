# employee-invites Specification

## Purpose

Defines how a team member is invited to join a business with their own account.

### Story

A manager invites a team member by email. The person opens the link, signs in, and their account is linked to the employee record. Invites are single-use and expire.

Related parts:

- [Employee creation](../../employee/employees/spec.md)
- [User registration](../../user/users/spec.md)

### Technical details

- `token`: Unguessable, single-use.
- `email`: Where the invite was sent.
- `employee_id`: The employee record to link.
- `status`: `PENDING`, `ACCEPTED`, `EXPIRED` or `REVOKED`.
- `expires_at`: Issue time plus 7 days.

## Requirements

### Requirement: Invites
The system SHALL let managers invite an employee by email with an unguessable token. A token MUST be single-use, expire after 7 days, and accepting it MUST link the signed-in user to the employee.

#### Scenario: Accept invite
- **WHEN** a signed-in user opens a valid invite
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
