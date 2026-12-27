# Spec Delta

## ADDED Requirements

### Requirement: Move the linked procedures
When a suggestion is approved, the system SHALL move every procedure linked to it to the result and remove the link. For a category this MUST be its group "Other". The answer and the moves MUST be stored together or not at all.

#### Scenario: Group added
- **WHEN** an admin adds a suggested group that two procedures wait for
- **THEN** both are in the new group and no longer wait

#### Scenario: Existing group in another category
- **WHEN** an admin answers with an existing group of a different category
- **THEN** the linked procedures are in that group and its category

#### Scenario: Category added
- **WHEN** an admin adds a suggested category
- **THEN** the linked procedures are in the group "Other" of the new category

#### Scenario: Only linked procedures
- **WHEN** the business has another procedure in the same group "Other" that is not linked
- **THEN** it stays where it is

#### Scenario: Refused answer
- **WHEN** the answer is refused, for example with `SLUG_TAKEN`
- **THEN** no procedure is moved and the links stay

#### Scenario: Client view
- **WHEN** an active procedure was moved
- **THEN** the public page and the search show it in the new category and group, and existing appointments are unchanged

#### Scenario: Procedure saved at the same moment
- **WHEN** a procedure that uses the suggestion is saved while an admin approves it
- **THEN** both succeed and the procedure ends up in the result

### Requirement: Rejection keeps the procedures
When a suggestion is rejected, the linked procedures SHALL stay in their group and keep the link, so that the business can read the reason there.

#### Scenario: Rejected
- **WHEN** an admin rejects a suggestion that an active procedure waits for
- **THEN** the procedure is still active in "Other" and can still be booked

### Requirement: Closest category for the admin
The system SHALL show admins the closest category that the business named for a suggested category.

#### Scenario: Suggested category
- **WHEN** a business suggested the category `Тату` with `permanent-makeup` as the closest one
- **THEN** the admin sees `permanent-makeup` with the suggestion, in the language of the page

#### Scenario: Older suggestion
- **WHEN** a suggested category has no closest category, because it was sent before this was asked
- **THEN** it is listed without one and can be answered
