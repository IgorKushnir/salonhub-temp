# Spec Delta

## ADDED Requirements

### Requirement: Closest category
The system SHALL require an existing active category as the closest one when a category is suggested, and MUST refuse it for a group. Procedures use the group "Other" of this category until the answer.

#### Scenario: Category with the closest one
- **WHEN** a manager suggests the category `Тату` with `permanent-makeup` as the closest one
- **THEN** the response is 201 and the suggestion contains this closest category

#### Scenario: Missing
- **WHEN** a category is suggested without a closest one
- **THEN** validation fails

#### Scenario: Sent for a group
- **WHEN** a group is suggested with a closest category
- **THEN** validation fails

#### Scenario: Unavailable
- **WHEN** the closest category does not exist or is inactive
- **THEN** the response is 422 with code `CATEGORY_NOT_AVAILABLE`

### Requirement: Choose a waiting suggestion
The procedure pages SHALL offer the waiting suggestions of the business next to the catalog entries, marked as waiting for approval. They MUST NOT be offered to other businesses or to clients. The page MUST say that clients see the procedure under "Other" until the answer.

#### Scenario: Waiting group
- **WHEN** the user chooses the category of a waiting group
- **THEN** the group field offers it after the groups of the catalog

#### Scenario: Waiting category
- **WHEN** the user chooses a waiting category
- **THEN** the group cannot be chosen, and the page names the closest category whose "Other" is used until the answer

#### Scenario: Second procedure
- **WHEN** the user creates another procedure while the suggestion still waits
- **THEN** they can choose the same suggestion without sending it again

#### Scenario: Answered suggestions
- **WHEN** a suggestion was approved or rejected
- **THEN** it is not offered as waiting

#### Scenario: Suggestions cannot be loaded
- **WHEN** loading the suggestions fails
- **THEN** a procedure can still be saved with a group of the catalog

## MODIFIED Requirements

### Requirement: Suggest from the procedure pages
The web app SHALL offer "Suggest a category" and "Suggest a group" next to these fields on the procedure pages. A suggestion that was sent MUST be chosen in the form at once. Apart from the category and group, sending MUST NOT save, change or clear the procedure being edited.

#### Scenario: Group in the chosen category
- **WHEN** the user has chosen a category and suggests a group
- **THEN** this category is already filled in

#### Scenario: Category while another is chosen
- **WHEN** the user has chosen a category and suggests a new category
- **THEN** the chosen one is already filled in as the closest one and can be changed

#### Scenario: Sent
- **WHEN** a suggestion was sent
- **THEN** it is chosen in the form and marked as waiting, the page says that the procedure moves by itself after an approval, and all other entered values are still there

#### Scenario: Not saved
- **WHEN** the user leaves the page after sending a suggestion, without saving the procedure
- **THEN** the suggestion still waits for an answer and no procedure is linked to it

#### Scenario: Missing name
- **WHEN** the user sends a suggestion without a name
- **THEN** an error is shown at the name and no request is sent

### Requirement: Answers on the procedures page
The web app SHALL show the `OWNER` and `MANAGER` the suggestions of the business on the procedures page with their status. Without suggestions this section MUST NOT be shown.

#### Scenario: Approved
- **WHEN** a suggestion was approved
- **THEN** the page names the category or group that is now used, in the language of the page, and does not ask to move procedures by hand

#### Scenario: Rejected
- **WHEN** a suggestion was rejected
- **THEN** the page shows the reason
