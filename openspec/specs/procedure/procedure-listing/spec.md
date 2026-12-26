# procedure-listing Specification

## Purpose

Defines which procedures are shown to staff and which are offered to clients for online booking.

### Story

Everyone who works in a business sees all its procedures, grouped by category and group, and can search by name or filter by category. Owners and managers open a procedure from there to edit it.

Clients see only what they can book: active procedures with online booking, performed by at least one active bookable employee.

Related parts:

- [Procedure creation](../procedures/spec.md)
- [Procedure editing](../procedure-editing/spec.md)
- [Employee procedures](../../employee-procedure/employee-procedures/spec.md)
- [Catalog suggestions](../../catalog-suggestion/catalog-suggestions/spec.md)

### Technical details

- `staff list`: All statuses, ordered by category, group and name.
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
