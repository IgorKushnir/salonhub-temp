# procedures Specification

## Purpose

Defines how a business adds a procedure (service) it offers, with duration, pause and price.

### Story

An owner or manager adds the services the business offers. They choose a category and one of its groups from the shared catalog and type the name themselves. Then they set how long the procedure takes, the pause after it and the price, and choose the employees who perform it. They also decide whether clients may book it online.

The procedure is active at once; nobody has to approve it. If no group fits, the business suggests a new category or group and chooses this suggestion at once. The procedure is in the group "Other" until an admin answers, and an approval moves it by itself. The business can also just use "Other".

Related parts:

- [Procedure editing](../procedure-editing/spec.md)
- [Procedure deletion](../procedure-deletion/spec.md)
- [Procedure listing](../procedure-listing/spec.md)
- [Procedure groups](../../procedure-group/procedure-groups/spec.md)
- [Catalog suggestions](../../catalog-suggestion/catalog-suggestions/spec.md)
- [Employee procedures](../../employee-procedure/employee-procedures/spec.md)

### Technical details

- `business_id`: Owner business.
- `group_id`: Catalog group; the category follows from it.
- `suggestion_id`: Sent instead of `group_id`. Stored while the procedure waits for the suggestion, and after a rejection.
- `name`: Text of 1 to 120 characters, the same in every language.
- `duration_min`: Positive integer minutes.
- `buffer_after_min`: Integer ≥ 0 minutes of pause after the procedure.
- `price`: Integer in minor units (kopiykas for UAH); none for `FREE`.
- `price_type`: `FIXED`, `FROM` or `FREE`.
- `online_booking`: Whether clients may book online.
- `status`: `ACTIVE` or `INACTIVE`.
- `employee_ids`: Employees who perform the procedure.

## Requirements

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

### Requirement: Price rules
The system SHALL require a price greater than 0 for `FIXED` and `FROM`, and MUST reject a price for `FREE`. Money MUST be integer minor units in the business currency (currently `UAH`).

#### Scenario: Free with price
- **WHEN** type is `FREE` and price is 50000
- **THEN** validation fails

#### Scenario: From price
- **WHEN** type is `FROM` and price is 50000
- **THEN** clients see "from 500.00 UAH"

### Requirement: Typed name
The system SHALL store the name of a procedure as one plain text of 1 to 120 characters, exactly as the business typed it apart from spaces around it. The name MUST be the same in every language and need not be unique.

#### Scenario: Name with spaces around it
- **WHEN** the name is `  Французький манікюр `
- **THEN** it is stored as `Французький манікюр` and shown like this on the English and the Ukrainian site

#### Scenario: Empty name
- **WHEN** the name is missing or has only spaces
- **THEN** validation fails

### Requirement: Category and group from fixed lists
The system SHALL store every procedure in an existing group. A new procedure MUST get an active group of an active category, chosen directly or [through a suggestion](../../catalog-suggestion/catalog-suggestions/spec.md). The category MUST follow from the group. A business MUST NOT be able to add a category or group, only to suggest one.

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
