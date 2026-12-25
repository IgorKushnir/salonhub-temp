# business-status Specification

## Purpose

Defines the lifecycle that takes a business from draft to published, and back out of public view.

### Story

A new business is a draft. When the owner is ready, they submit it for review. A platform admin approves it (it becomes public) or rejects it with a reason, after which the owner can fix and resubmit. A published business can be hidden and shown again.

Each admin decision is written to the moderation log.

Related parts:

- [Business creation](../businesses/spec.md)
- [Moderation log](../../moderation-event/moderation-events/spec.md)
- [Business location](../../location/locations/spec.md)
- [Business listing and public visibility](../business-listing/spec.md)

### Technical details

- `DRAFT`: Only owner and staff can see it.
- `PENDING_REVIEW`: Waiting for an admin decision.
- `PUBLISHED`: Visible to everyone and bookable online.
- `REJECTED`: Not public; owner sees the reason.
- `HIDDEN`: Taken out of public view; can be republished.
- `Allowed transitions`: DRAFT→PENDING_REVIEW, PENDING_REVIEW→PUBLISHED, PENDING_REVIEW→REJECTED, REJECTED→PENDING_REVIEW, PUBLISHED→HIDDEN, HIDDEN→PUBLISHED.

## Requirements

### Requirement: Business status lifecycle
The system SHALL restrict business status to `DRAFT`, `PENDING_REVIEW`, `PUBLISHED`, `REJECTED` and `HIDDEN`, with only the allowed transitions. New businesses start as `DRAFT`.

#### Scenario: Submit for review
- **WHEN** an owner submits a `DRAFT` business
- **THEN** its status becomes `PENDING_REVIEW`

#### Scenario: Illegal jump
- **WHEN** a transition `DRAFT→PUBLISHED` is requested
- **THEN** it is rejected

#### Scenario: Resubmit after rejection
- **WHEN** an owner resubmits a `REJECTED` business
- **THEN** its status becomes `PENDING_REVIEW`

### Requirement: Submission prerequisites
The system SHALL refuse to submit a business for review unless it has a location, at least one working-hours entry, and at least one active procedure.

#### Scenario: No location
- **WHEN** an owner submits a business without a location
- **THEN** the submission is rejected and names the missing location
