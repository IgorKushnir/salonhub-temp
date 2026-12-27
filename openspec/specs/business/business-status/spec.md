# business-status Specification

## Purpose

Defines the lifecycle that takes a business from draft to published, and back out of public view.

### Story

A new business is a draft. When the owner is ready, they submit it for review. An admin of SalonHub approves it (it becomes public) or rejects it with a reason, after which the owner can fix and resubmit. A published business can be hidden and shown again, by its owner or by an admin.

What an admin has hidden, only an admin can show again. What the owner has hidden, only the owner shows again.

When the name, description or main category of a published business changes, it waits for approval again and is not public until then. When they change while the business is hidden, it waits for approval as soon as the owner shows it.

Each admin decision is written to the moderation log.

Related parts:

- [Business creation](../businesses/spec.md)
- [Sending a business for approval](../business-submission/spec.md)
- [Hiding and showing a business](../business-publication/spec.md)
- [Changes that need a new approval](../business-editing/spec.md)
- [Reviewing a business](../../admin/business-review/spec.md)
- [Moderation log](../../moderation-event/moderation-events/spec.md)
- [Business location](../../location/locations/spec.md)
- [Business listing and public visibility](../business-listing/spec.md)

### Technical details

- `DRAFT`: Only owner and staff can see it.
- `PENDING_REVIEW`: Waiting for an admin decision.
- `PUBLISHED`: Visible to everyone.
- `REJECTED`: Not public; owner sees the reason.
- `HIDDEN`: Taken out of public view by its owner or an admin; whoever hid it can show it again.
- `Allowed transitions`: DRAFT→PENDING_REVIEW, PENDING_REVIEW→PUBLISHED, PENDING_REVIEW→REJECTED, REJECTED→PENDING_REVIEW, PUBLISHED→HIDDEN, PUBLISHED→PENDING_REVIEW, HIDDEN→PUBLISHED, HIDDEN→PENDING_REVIEW.
- `PUBLISHED→PENDING_REVIEW`: Happens only through a change that needs a new approval; the owner cannot send a published business.
- `HIDDEN→PENDING_REVIEW`: Happens when the owner shows a business whose name, description or main category was changed while it was hidden.

## Requirements

### Requirement: Business status lifecycle
The system SHALL restrict business status to `DRAFT`, `PENDING_REVIEW`, `PUBLISHED`, `REJECTED` and `HIDDEN`, with only the allowed transitions. New businesses start as `DRAFT`. A `PUBLISHED` or `HIDDEN` business MAY return to `PENDING_REVIEW`.

#### Scenario: Submit for review
- **WHEN** an owner submits a `DRAFT` business
- **THEN** its status becomes `PENDING_REVIEW`

#### Scenario: Illegal jump
- **WHEN** a transition `DRAFT→PUBLISHED` is requested
- **THEN** it is rejected

#### Scenario: Resubmit after rejection
- **WHEN** an owner resubmits a `REJECTED` business
- **THEN** its status becomes `PENDING_REVIEW`

#### Scenario: Back to waiting
- **WHEN** the name of a `PUBLISHED` business is changed
- **THEN** its status becomes `PENDING_REVIEW`

#### Scenario: Hidden and changed
- **WHEN** the owner shows a `HIDDEN` business whose name was changed while it was hidden
- **THEN** its status becomes `PENDING_REVIEW`

### Requirement: Submission prerequisites
The system SHALL refuse to submit a business for review, and to approve it, unless it has a location, at least one working-hours entry, and at least one active procedure.

#### Scenario: No location
- **WHEN** an owner submits a business without a location
- **THEN** the submission is rejected and names the missing location

#### Scenario: Approve without a procedure
- **WHEN** an admin approves a waiting business that has no active procedure any more
- **THEN** the approval is refused and names the missing procedure

### Requirement: Approval before publication
The system SHALL make a business public for the first time only through the approval of an admin. No request of an owner or employee MUST be able to do it.

#### Scenario: Owner sets the status
- **WHEN** an owner sends `status: PUBLISHED` with an update of their draft
- **THEN** validation fails and the business stays a draft

### Requirement: Showing a hidden business again
The system SHALL let only an admin show a business that an admin has hidden, and only the owner show one that the owner has hidden.

#### Scenario: Hidden by the owner
- **WHEN** an admin tries to unhide a business that its owner has hidden
- **THEN** the action is refused and no moderation event is stored

#### Scenario: Hidden by an admin
- **WHEN** an admin unhides a business that an admin has hidden
- **THEN** its status becomes `PUBLISHED` and an `UNHIDE` event is stored
