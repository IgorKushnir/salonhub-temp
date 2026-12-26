# Spec Delta

## MODIFIED Requirements

### Requirement: Procedure contract
The system SHALL define a procedure with business, group, name, `duration_min`, `buffer_after_min`, price, price type, `online_booking` and status. Duration MUST be a positive integer and buffer an integer ≥ 0. Status MUST be `ACTIVE` or `INACTIVE`.

#### Scenario: Valid procedure
- **WHEN** duration is 60, buffer is 10, price type `FIXED` and price 80000
- **THEN** it passes validation

#### Scenario: Zero duration
- **WHEN** `duration_min` is 0
- **THEN** validation fails

#### Scenario: Removed status
- **WHEN** the status is `PENDING`
- **THEN** validation fails

## REMOVED Requirements

### Requirement: Template or custom name
**Reason**: Businesses type the name themselves, so there is nothing to choose between.
**Migration**: Every procedure gets a required `name`. A procedure without a custom name takes the name of its template.

### Requirement: Custom procedures need approval
**Reason**: Every name is typed now, so every procedure would wait for an approval that nobody can give yet.
**Migration**: `PENDING` procedures become `ACTIVE`. Inactive procedures stay not bookable, see "Online booking flag" in [procedure listing](../procedure-listing/spec.md).

## ADDED Requirements

### Requirement: Typed name
The system SHALL store the name of a procedure as one plain text of 1 to 120 characters, exactly as the business typed it apart from spaces around it. The name MUST be the same in every language and need not be unique.

#### Scenario: Name with spaces around it
- **WHEN** the name is `  Французький манікюр `
- **THEN** it is stored as `Французький манікюр` and shown like this on the English and the Ukrainian site

#### Scenario: Empty name
- **WHEN** the name is missing or has only spaces
- **THEN** validation fails

### Requirement: Category and group from fixed lists
The system SHALL accept only an existing active group of an active category for a new procedure. The category MUST follow from the group. A business MUST NOT be able to add a category or group, only to [suggest](../../catalog-suggestion/catalog-suggestions/spec.md) one.

#### Scenario: Unavailable group
- **WHEN** the group does not exist, is inactive or belongs to an inactive category
- **THEN** the response is 422 with code `GROUP_NOT_AVAILABLE`

### Requirement: Create a procedure through the API
The system SHALL let the `OWNER` and `MANAGER` of a business create a procedure, together with the employees who perform it. A new procedure MUST be `ACTIVE`.

#### Scenario: Created
- **WHEN** a manager sends a group, name, duration, price and two employees
- **THEN** the response is 201 with an `ACTIVE` procedure performed by these two

#### Scenario: Employee role
- **WHEN** an `EMPLOYEE` creates a procedure
- **THEN** the response is 403 and nothing is created

#### Scenario: Stranger
- **WHEN** a signed-in user who does not work in the business creates a procedure
- **THEN** the response is 404

#### Scenario: Foreign performer
- **WHEN** one of the employees belongs to another business
- **THEN** the response is 422 with code `OTHER_BUSINESS` and no procedure is created

### Requirement: Procedure creation page
The web app SHALL provide a page to create a procedure with category, group, name, duration, pause, price, price type, online booking and performers. All active employees MUST be chosen at the start. After creation the list of procedures opens.

#### Scenario: Group depends on the category
- **WHEN** no category is chosen
- **THEN** the group cannot be chosen

#### Scenario: Change the category
- **WHEN** the user chooses another category after choosing a group
- **THEN** the group is cleared and offers only groups of the new category

#### Scenario: Price in hryvnias
- **WHEN** the user enters the price `1000.50`
- **THEN** 100050 minor units are sent

#### Scenario: Free procedure
- **WHEN** the user chooses the price type "free"
- **THEN** the price field disappears and no price is sent

#### Scenario: Missing fields
- **WHEN** the user submits without a group, name or duration
- **THEN** an error is shown at each of these fields and no request is sent

#### Scenario: Nobody performs it
- **WHEN** online booking is on and no employee is chosen
- **THEN** the page warns that clients cannot book it, and saving stays possible
