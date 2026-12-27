# Spec Delta

## ADDED Requirements

### Requirement: Decisions only by admins
The system SHALL accept a decision about a business only from an admin and take the admin from the session.

#### Scenario: Owner decides
- **WHEN** an owner who is not an admin approves their own business
- **THEN** the response is 403, the status does not change and no event is stored

#### Scenario: Foreign admin
- **WHEN** the request contains `admin_id`
- **THEN** validation fails

### Requirement: What a business sees of a decision
The system SHALL show the staff of a business the action, reason and time of the latest decision about it, and MUST NOT show who decided.

#### Scenario: Rejected
- **WHEN** the owner reads a rejected business
- **THEN** the reason and the time are returned, without the name or id of the admin
