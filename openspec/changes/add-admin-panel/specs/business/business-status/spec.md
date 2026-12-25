# Spec Delta

## MODIFIED Requirements

### Requirement: Business status lifecycle
The system SHALL restrict business status to `DRAFT`, `PENDING_REVIEW`, `PUBLISHED`, `REJECTED` and `HIDDEN`, with only the allowed transitions. New businesses start as `DRAFT`. A `PUBLISHED` business MAY return to `PENDING_REVIEW`.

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

### Requirement: Submission prerequisites
The system SHALL refuse to submit a business for review, and to approve it, unless it has a location, at least one working-hours entry, and at least one active procedure.

#### Scenario: No location
- **WHEN** an owner submits a business without a location
- **THEN** the submission is rejected and names the missing location

#### Scenario: Approve without a procedure
- **WHEN** an admin approves a waiting business that has no active procedure any more
- **THEN** the approval is refused and names the missing procedure

## ADDED Requirements

### Requirement: Approval before publication
The system SHALL make a business public for the first time only through the approval of an admin. No request of an owner or employee MUST be able to do it.

#### Scenario: Owner sets the status
- **WHEN** an owner sends `status: PUBLISHED` with an update of their draft
- **THEN** validation fails and the business stays a draft
