# moderation-events Specification

## Purpose

Defines the audit trail of admin decisions about businesses.

### Story

Every time an admin approves, rejects, hides or unhides a business, the decision is recorded with who made it and why. The log cannot be edited or deleted, so decisions can always be explained later. The staff of the business see the latest decision and its reason, but not who made it.

Related parts:

- [Business publication status](../../business/business-status/spec.md)
- [Reviewing a business](../../admin/business-review/spec.md)
- [Sending a business for approval](../../business/business-submission/spec.md)

### Technical details

- `id`: UUID.
- `business_id`: The business the decision is about.
- `action`: `APPROVE`, `REJECT`, `HIDE` or `UNHIDE`.
- `admin_id`: The admin user who acted.
- `reason`: Text; required for `REJECT` and `HIDE`.
- `created_at`: ISO 8601 UTC timestamp.

## Requirements

### Requirement: Moderation audit trail
The system SHALL record a moderation event for every admin action on a business. A reason MUST be required for `REJECT` and `HIDE`, and events MUST NOT be editable or deletable.

#### Scenario: Reject without reason
- **WHEN** an admin rejects a business without a reason
- **THEN** validation fails

#### Scenario: Approval is logged
- **WHEN** an admin approves a `PENDING_REVIEW` business
- **THEN** status becomes `PUBLISHED` and an `APPROVE` event is stored

#### Scenario: Immutable
- **WHEN** an update to an existing event is attempted
- **THEN** it is refused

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
