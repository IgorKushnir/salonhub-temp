# suggestion-review Specification

## Purpose

Defines how admins answer suggestions of businesses for new categories and groups, so that the shared catalog grows without duplicates.

### Story

Businesses suggest categories and groups that they miss. An admin sees the waiting suggestions, the oldest first, each with its name, kind, category, comment and the business it comes from.

The admin has three answers. They can add the entry: they check the spelling, give the name in both languages and a web address, and it is available to every business at once. They can point to an entry that already fits, because people use different words for the same thing. Or they reject the suggestion with a reason, which the business reads.

If several businesses suggest the same, each suggestion is answered. After adding it once, the admin points the others to the new entry.

Related parts:

- [Catalog suggestions](../../catalog-suggestion/catalog-suggestions/spec.md)
- [Catalog categories](../../category/categories/spec.md)
- [Procedure groups](../../procedure-group/procedure-groups/spec.md)
- [Admins](../admins/spec.md)

### Technical details

- `Row`: kind, suggested name, category of a group, comment, time, and the name of the business. Nothing about people.
- `Add`: name in English and Ukrainian, and a slug, which is proposed from the English name.
- `Use existing`: any active entry of the same kind; a group may belong to another category than suggested.
- `Reject`: a reason of 1 to 500 characters.
- `Order`: a new category goes to the end; a new group goes to the end, but before "Other".

## Requirements

### Requirement: List of waiting suggestions
The system SHALL give admins the pending suggestions, the oldest first, with pagination. Suggestions of deleted businesses MUST NOT appear.

#### Scenario: Order
- **WHEN** one suggestion was sent yesterday and another today
- **THEN** the one from yesterday comes first

#### Scenario: Private data
- **WHEN** the list is returned
- **THEN** the business is only a name, without its owner, employees or contacts

#### Scenario: Not an admin
- **WHEN** a business owner who is not an admin requests the list or answers a suggestion
- **THEN** the response is 403 and nothing changes

### Requirement: Add a suggestion to the catalog
The system SHALL let an admin add a pending suggestion as an active category or group with a name in every language and a slug. It MUST be available to all businesses at once. A new category MUST get the group "Other".

#### Scenario: Group added
- **WHEN** an admin adds a suggested group with both names
- **THEN** every business can choose it, and the suggestion is `APPROVED` with this group as the result

#### Scenario: Category added
- **WHEN** an admin adds a suggested category
- **THEN** it is last in the catalog and a procedure can be created in its group "Other"

#### Scenario: Missing translation
- **WHEN** one of the names is empty
- **THEN** validation fails and nothing is added

#### Scenario: Taken slug
- **WHEN** the slug is used by another category, or by another group of the same category
- **THEN** the response is 409 with code `SLUG_TAKEN` and the suggestion stays pending

#### Scenario: Category switched off meanwhile
- **WHEN** the category of a suggested group is inactive by now
- **THEN** the response is 422 with code `CATEGORY_NOT_AVAILABLE` and the suggestion stays pending

### Requirement: Point to an existing entry
The system SHALL let an admin answer a suggestion with an active entry of the same kind that already exists. The catalog MUST NOT change.

#### Scenario: Same thing in other words
- **WHEN** an admin answers the suggestion `Лазер` with the group `laser-hair-removal`
- **THEN** the suggestion is `APPROVED` with that group as the result, and no group is added

#### Scenario: Wrong kind
- **WHEN** an admin answers a suggested group with a category, or with an inactive entry
- **THEN** the response is 422 with code `RESULT_NOT_AVAILABLE`

### Requirement: Reject a suggestion
The system SHALL let an admin reject a pending suggestion with a reason that the business can read.

#### Scenario: Rejected
- **WHEN** an admin rejects a suggestion with a reason
- **THEN** it is `REJECTED` and the business sees the reason

#### Scenario: No reason
- **WHEN** the reason is missing or has only spaces
- **THEN** validation fails and the suggestion stays pending

### Requirement: Answer once
The system SHALL accept only one answer per suggestion.

#### Scenario: Two admins
- **WHEN** two admins answer the same suggestion simultaneously
- **THEN** one answer is stored and the other gets 409 with code `SUGGESTION_DECIDED`

### Requirement: Suggestions page
The web app SHALL provide a page in the admin panel with the waiting suggestions, their total number and the three answers.

#### Scenario: Prepared form
- **WHEN** the admin chooses to add a suggestion written in Ukrainian
- **THEN** the suggested text is in the Ukrainian name, the English name is empty, and the slug follows the English name until the admin edits it

#### Scenario: Answered
- **WHEN** a suggestion was answered
- **THEN** it leaves the list and the total is smaller by one

#### Scenario: Answered by someone else
- **WHEN** the server answers `SUGGESTION_DECIDED`
- **THEN** the page says so and loads the list again

#### Scenario: Taken slug on the page
- **WHEN** the server answers `SLUG_TAKEN`
- **THEN** the message appears at the slug and the entered values stay

#### Scenario: Nothing to do
- **WHEN** no suggestion waits
- **THEN** the page says so
