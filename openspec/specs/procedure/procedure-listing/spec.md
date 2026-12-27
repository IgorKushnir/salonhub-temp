# procedure-listing Specification

## Purpose

Defines which procedures are shown to staff and which are offered to clients for online booking.

### Story

Everyone who works in a business sees all its procedures, grouped by category and group, and can search by name or filter by category. Owners and managers open a procedure from there to edit it.

A procedure that waits for a suggested category or group is listed under its real group, "Other", with a mark. Owners and managers also see there that a suggestion was rejected.

Clients see only what they can book: active procedures with online booking, performed by at least one active bookable employee.

Related parts:

- [Procedure creation](../procedures/spec.md)
- [Procedure editing](../procedure-editing/spec.md)
- [Employee procedures](../../employee-procedure/employee-procedures/spec.md)
- [Catalog suggestions](../../catalog-suggestion/catalog-suggestions/spec.md)

### Technical details

- `staff list`: All statuses, ordered by category, group and name.
- `suggestion`: Kind, name, status and reason of the linked suggestion; only for `OWNER` and `MANAGER`.
- `client list`: `ACTIVE` with `online_booking` and at least one active bookable performer.
- `deleted procedures`: In neither list.

## Requirements

### Requirement: Online booking flag
The system SHALL offer a procedure for online booking only when `online_booking` is true, its status is `ACTIVE`, and at least one active bookable employee performs it.

#### Scenario: No performer
- **WHEN** an active online procedure has no assigned bookable employee
- **THEN** it is not offered for online booking

#### Scenario: Only performer became inactive
- **WHEN** the only employee who performs it is inactive
- **THEN** it is not offered for online booking

### Requirement: Staff list of procedures
The system SHALL give everyone who works in a business all its procedures in every status, with category, group and performers. They MUST be ordered by category, group and then name.

#### Scenario: All statuses
- **WHEN** a business has an active and an inactive procedure
- **THEN** both are returned

#### Scenario: Stranger
- **WHEN** a signed-in user who does not work in the business requests the list
- **THEN** the response is 404

### Requirement: Procedures page
The web app SHALL show the procedures under headings of their category and group, each with name, duration, price and a mark when inactive. The page MUST offer a search by name and a category filter, and be reachable from a card on the business home page that shows the number of procedures.

#### Scenario: Card data
- **WHEN** a procedure takes 60 minutes and costs from 100000 minor units
- **THEN** its card shows 1 hour and "from 1000.00 UAH" in the language of the page

#### Scenario: Search
- **WHEN** the user types `французький`
- **THEN** only procedures with this text in the name stay, whatever the letter case, and headings without procedures disappear

#### Scenario: Category filter
- **WHEN** the user opens the category filter
- **THEN** it offers only categories in which the business has procedures

#### Scenario: Nothing found
- **WHEN** no procedure matches the search
- **THEN** the page says so and offers to clear the search

#### Scenario: No procedures
- **WHEN** the business has no procedures
- **THEN** the page explains it and offers to create the first one

#### Scenario: Loading fails
- **WHEN** the list cannot be loaded
- **THEN** an error with a way to try again is shown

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
