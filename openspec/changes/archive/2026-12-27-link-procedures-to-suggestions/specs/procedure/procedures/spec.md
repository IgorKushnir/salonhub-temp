# Spec Delta

## ADDED Requirements

### Requirement: Procedure with a waiting suggestion
The system SHALL accept a suggestion of the same business instead of a group. The procedure MUST then be stored in the group "Other" of the category of the suggested group, or of the closest category of a suggested category, and be linked to the suggestion. Exactly one of group and suggestion MUST be given.

#### Scenario: Waiting group
- **WHEN** a manager creates a procedure with a waiting group in `nails`
- **THEN** the response is 201 with an `ACTIVE` procedure in the group "Other" of `nails`, linked to the suggestion

#### Scenario: Waiting category
- **WHEN** a manager creates a procedure with a waiting category whose closest one is `permanent-makeup`
- **THEN** it is in the group "Other" of `permanent-makeup`, linked to the suggestion

#### Scenario: Booking while waiting
- **WHEN** the procedure has online booking and a bookable employee
- **THEN** clients can book it at once and see it under "Other", without the suggested name

#### Scenario: Both or neither
- **WHEN** a new procedure has both a group and a suggestion, or neither
- **THEN** validation fails

#### Scenario: Foreign suggestion
- **WHEN** the suggestion does not exist or belongs to another business
- **THEN** the response is 422 with code `SUGGESTION_NOT_AVAILABLE` and nothing is created

#### Scenario: No closest category
- **WHEN** the suggestion is a category that was sent before the closest one was asked
- **THEN** the response is 422 with code `SUGGESTION_NOT_AVAILABLE`

#### Scenario: Category switched off meanwhile
- **WHEN** the category whose "Other" would be used is inactive
- **THEN** the response is 422 with code `GROUP_NOT_AVAILABLE`

### Requirement: Suggestion answered before saving
The system SHALL accept a suggestion that was answered while the form was open.

#### Scenario: Approved meanwhile
- **WHEN** a procedure is created with a suggestion that was approved a moment ago
- **THEN** it is in the resulting group, or in "Other" of the resulting category, and is not linked

#### Scenario: Rejected meanwhile
- **WHEN** a procedure is created with a suggestion that was rejected a moment ago
- **THEN** it is in "Other" and linked, so that the business sees the reason

## MODIFIED Requirements

### Requirement: Category and group from fixed lists
The system SHALL store every procedure in an existing group. A new procedure MUST get an active group of an active category, chosen directly or [through a suggestion](../../catalog-suggestion/catalog-suggestions/spec.md). The category MUST follow from the group. A business MUST NOT be able to add a category or group, only to suggest one.

#### Scenario: Unavailable group
- **WHEN** the group does not exist, is inactive or belongs to an inactive category
- **THEN** the response is 422 with code `GROUP_NOT_AVAILABLE`
