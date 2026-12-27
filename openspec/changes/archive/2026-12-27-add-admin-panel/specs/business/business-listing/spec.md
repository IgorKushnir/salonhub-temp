# Spec Delta

## MODIFIED Requirements

### Requirement: Public visibility
The system SHALL expose a business to anonymous clients (search, profile, booking) only while its status is `PUBLISHED`, that is, approved by an admin. Owners and staff MUST still see it in any status.

#### Scenario: Unpublished business
- **WHEN** an anonymous client requests a `HIDDEN` business by slug
- **THEN** it is reported as not found

#### Scenario: Owner sees draft
- **WHEN** the owner requests their `DRAFT` business
- **THEN** it is returned

#### Scenario: Not approved
- **WHEN** businesses are listed publicly and one is a `DRAFT`, one `PENDING_REVIEW` and one `REJECTED`
- **THEN** none of them is in the list

#### Scenario: Waiting again
- **WHEN** an approved business goes back to waiting because of a new name
- **THEN** it is absent from the next public list, and present again after the approval
