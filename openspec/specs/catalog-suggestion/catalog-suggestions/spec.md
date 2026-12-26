# catalog-suggestions Specification

## Purpose

Defines how a business suggests a category or group that is missing from the shared catalog, and how it learns what became of the suggestion.

### Story

Categories and groups are the same for everyone, so that clients can compare salons. Sometimes one is missing. While adding a procedure, an owner or manager can suggest a category or a group: they type its name and, if they like, a comment.

The suggestion changes nothing at once. The business does not have to wait: it saves the procedure in the group "Other" of the closest category. An admin of SalonHub looks at the suggestion and adds it for everyone, points to an entry that already fits, or rejects it with a reason.

The business sees the answer on its procedures page and can then move the procedure to the new group. SalonHub does not move it, because it cannot know which procedures were meant.

Related parts:

- [Procedure creation](../../procedure/procedures/spec.md)
- [Procedure groups](../../procedure-group/procedure-groups/spec.md)
- [Catalog categories](../../category/categories/spec.md)

### Technical details

- `business_id`: the business that suggested it.
- `kind`: `CATEGORY` or `GROUP`.
- `category_id`: for a group, the category it should belong to; empty for a category.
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
The web app SHALL offer "Suggest a category" and "Suggest a group" next to these fields on the procedure pages. Sending a suggestion MUST NOT save, change or clear the procedure being edited.

#### Scenario: Group in the chosen category
- **WHEN** the user has chosen a category and suggests a group
- **THEN** this category is already filled in

#### Scenario: Sent
- **WHEN** a suggestion was sent
- **THEN** the page says that SalonHub will look at it and advises using the group "Other" until then, and all entered values of the procedure are still there

#### Scenario: Missing name
- **WHEN** the user sends a suggestion without a name
- **THEN** an error is shown at the name and no request is sent

### Requirement: Answers on the procedures page
The web app SHALL show the `OWNER` and `MANAGER` the suggestions of the business on the procedures page with their status. Without suggestions this section MUST NOT be shown.

#### Scenario: Approved
- **WHEN** a suggestion was approved
- **THEN** the page names the category or group to use, in the language of the page

#### Scenario: Rejected
- **WHEN** a suggestion was rejected
- **THEN** the page shows the reason
