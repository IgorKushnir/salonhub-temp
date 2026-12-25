# moderation-events Specification

## Purpose

Defines the audit trail of admin decisions about businesses.

### Story

Every time an admin approves, rejects, hides or unhides a business, the decision is recorded with who made it and why. The log cannot be edited or deleted, so decisions can always be explained later.

Related parts:

- [Business publication status](../../business/business-status/spec.md)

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
