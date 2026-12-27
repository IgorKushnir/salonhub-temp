# Spec Delta

## ADDED Requirements

### Requirement: Suggestion in the staff list
The system SHALL give the `OWNER` and `MANAGER` the linked suggestion of each procedure with its kind, name, status and reason. An `EMPLOYEE` and clients MUST NOT receive it.

#### Scenario: Manager
- **WHEN** a manager requests the procedures and one waits for a suggestion
- **THEN** this procedure contains the suggestion with the status `PENDING`

#### Scenario: Employee role
- **WHEN** an `EMPLOYEE` requests the same list
- **THEN** the procedure is there, without the suggestion

### Requirement: Mark on the procedures page
The procedures page SHALL mark a procedure that waits for a suggestion or whose suggestion was rejected. It MUST stay under the heading of its real category and group.

#### Scenario: Waiting
- **WHEN** a procedure waits for the group `Японський манікюр`
- **THEN** its card is under "Other" and says that `Японський манікюр` waits for approval

#### Scenario: Rejected
- **WHEN** the suggestion was rejected
- **THEN** the card says so and offers to choose a group, which opens the procedure

#### Scenario: Approved
- **WHEN** the suggestion was approved and the page is loaded again
- **THEN** the procedure is under its new heading without a mark
