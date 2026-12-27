# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Showing a hidden business again
The system SHALL let only an admin show a business that an admin has hidden, and only the owner show one that the owner has hidden.

#### Scenario: Hidden by the owner
- **WHEN** an admin tries to unhide a business that its owner has hidden
- **THEN** the action is refused and no moderation event is stored

#### Scenario: Hidden by an admin
- **WHEN** an admin unhides a business that an admin has hidden
- **THEN** its status becomes `PUBLISHED` and an `UNHIDE` event is stored
