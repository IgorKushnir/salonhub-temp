# Spec Delta

## ADDED Requirements

### Requirement: Deleting the account of an admin
The system SHALL let an admin delete their own account like any other user. The admin right MUST end, invites they created that are still pending MUST be revoked, and invites issued for their email MUST be removed.

#### Scenario: Admin with decisions
- **WHEN** an admin who has approved a business deletes their account
- **THEN** the account is anonymized, the decision stays in the log, and the account is no longer in the list of admins

#### Scenario: Email of the invite
- **WHEN** a former admin has deleted their account
- **THEN** no admin invite contains their email

#### Scenario: Last admin
- **WHEN** the only admin deletes their account
- **THEN** the account is deleted, and a new admin can be created with the server command
