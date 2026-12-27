# Spec Delta

## ADDED Requirements

### Requirement: Change the group while a suggestion waits
The system SHALL let the `OWNER` and `MANAGER` choose a group or a suggestion for an existing procedure, but not both in one edit. Choosing a group MUST remove the link, so that a later answer does not move the procedure. An edit without either MUST keep both the group and the link.

#### Scenario: Own choice wins
- **WHEN** the owner chooses the group `manicure` while the suggestion waits, and an admin approves it later
- **THEN** the procedure stays in `manicure`

#### Scenario: Keep "Other"
- **WHEN** the current group "Other" is sent as the group
- **THEN** the procedure stays there and the link is removed

#### Scenario: Other fields
- **WHEN** only the price is changed while the suggestion waits
- **THEN** the procedure is still linked and moves after an approval

#### Scenario: Link an existing procedure
- **WHEN** the owner chooses a waiting suggestion for a procedure in the group `manicure`
- **THEN** it moves to the matching "Other" and is linked

#### Scenario: Page opened before the answer
- **WHEN** the page is saved with a suggestion that was approved after the page was opened
- **THEN** the procedure is in the result and is not linked

#### Scenario: Both sent
- **WHEN** an edit has both a group and a suggestion
- **THEN** validation fails

### Requirement: Suggestion on the edit page
The edit page SHALL show a waiting suggestion as the chosen category or group. After a rejection it MUST show the suggested name with the reason, and the real group as chosen.

#### Scenario: Waiting
- **WHEN** the user opens a procedure that waits for a suggested group
- **THEN** the group field shows the suggested name, marked as waiting for approval

#### Scenario: Rejected
- **WHEN** the user opens a procedure whose suggestion was rejected
- **THEN** the page shows the reason, "Other" is chosen, and another group can be chosen

#### Scenario: Saved after a rejection
- **WHEN** the user saves this page, with "Other" or another group
- **THEN** the notice about the rejection is not shown again
