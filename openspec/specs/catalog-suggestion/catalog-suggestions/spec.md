# catalog-suggestions Specification

## Purpose

Defines how a business suggests a category or group that is missing from the shared catalog, and how it learns what became of the suggestion.

### Story

Categories and groups are the same for everyone, so that clients can compare salons. Sometimes one is missing. While adding a procedure, an owner or manager can suggest a category or a group: they type its name and, if they like, a comment. For a new category they also name the existing one that is closest to it.

The suggestion does not change the catalog at once, but the business does not have to wait. It chooses the suggestion in the procedure as if it were already there. Until the answer, clients see the procedure in the group "Other": of the category of the suggested group, or of the closest category. An admin of SalonHub looks at the suggestion and adds it for everyone, points to an entry that already fits, or rejects it with a reason.

After an approval, SalonHub moves the procedures that were saved with this suggestion to the result by itself. Other procedures in "Other" stay, because nobody said that they were meant. The business sees the answer on its procedures page. After a rejection it reads the reason there and can choose another group.

Related parts:

- [Procedure creation](../../procedure/procedures/spec.md)
- [Answers of the admins](../../admin/suggestion-review/spec.md)
- [Procedure groups](../../procedure-group/procedure-groups/spec.md)
- [Catalog categories](../../category/categories/spec.md)

### Technical details

- `business_id`: the business that suggested it.
- `kind`: `CATEGORY` or `GROUP`.
- `category_id`: for a group, the category it should belong to; empty for a category.
- `nearest_category_id`: for a category, the existing one closest to it; empty for a group and for suggestions sent before this was asked.
- `name`: one text of 1 to 120 characters in any language. The admin provides the names in both languages.
- `comment`: optional, up to 500 characters, read by the admin.
- `status`: `PENDING`, `APPROVED` or `REJECTED`.
- `reason`: why it was rejected.
- `result`: the category or group to use after an approval, new or already existing.

## Requirements

### Requirement: Suggest a category or group
The system SHALL let the `OWNER` and `MANAGER` of a business suggest a category, or a group in an active category. A suggestion MUST be `PENDING` and MUST NOT change the catalog.

#### Scenario: Suggest a group
- **WHEN** a manager suggests the group `Японський манікюр` in `nails`
- **THEN** the response is 201 with a `PENDING` suggestion, and the catalog is unchanged for everyone

#### Scenario: Employee role
- **WHEN** an `EMPLOYEE` sends a suggestion
- **THEN** the response is 403 and nothing is stored

#### Scenario: Group without a category
- **WHEN** a group is suggested without a category
- **THEN** validation fails

#### Scenario: Unavailable category
- **WHEN** the category of a suggested group does not exist or is inactive
- **THEN** the response is 422 with code `CATEGORY_NOT_AVAILABLE`

### Requirement: No needless suggestions
The system SHALL refuse a suggestion whose name, whatever the letter case, is already in the active catalog in any language, or already waits from the same business. A business MUST NOT have more than 10 pending suggestions.

#### Scenario: Already in the catalog
- **WHEN** a business suggests the group `педикюр` in `nails`
- **THEN** the response is 409 with code `ALREADY_IN_CATALOG`, and the page offers to choose the existing group

#### Scenario: Same name in another category
- **WHEN** a group is suggested with a name that exists only in a different category
- **THEN** it is accepted

#### Scenario: Suggested twice
- **WHEN** the same business sends the same suggestion again while it is pending, also at the same moment
- **THEN** the response is 409 with code `ALREADY_SUGGESTED`

#### Scenario: Two businesses
- **WHEN** two businesses suggest the same name
- **THEN** both suggestions are accepted and each business gets its own answer

#### Scenario: Too many
- **WHEN** a business with 10 pending suggestions sends another
- **THEN** the response is 409 with code `TOO_MANY_SUGGESTIONS`

### Requirement: Suggestions of a business
The system SHALL give the `OWNER` and `MANAGER` the suggestions of their business, newest first, with status, reason and result. They MUST NOT see suggestions of other businesses or who decided.

#### Scenario: Other business
- **WHEN** another business has suggestions
- **THEN** they are not in the list

#### Scenario: Employee role
- **WHEN** an `EMPLOYEE` requests the list
- **THEN** the response is 403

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
