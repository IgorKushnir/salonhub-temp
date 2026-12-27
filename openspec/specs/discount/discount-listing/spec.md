# discount-listing Specification

## Purpose

Defines the page where an owner or manager keeps the list of ready discounts of a business.

The owner opens the Discounts page, adds, changes or removes rows, and saves the whole list at once.

Related parts: [Ready discounts](../discounts/spec.md).

## Requirements

### Requirement: Discounts page
The web app SHALL show a Discounts page for a business with the business's ready discounts as an editable list, each row with a name, a size, and a type chosen between % and ₴.

#### Scenario: Empty list
- **WHEN** the business has no discounts
- **THEN** the page says that there are no discounts yet and shows an "Add discount" action

#### Scenario: Add a row
- **WHEN** the user chooses "Add discount"
- **THEN** a new empty row appears with the type % selected

#### Scenario: Remove a row
- **WHEN** the user removes a row and saves
- **THEN** the discount is no longer in the list after a reload

### Requirement: Saving the list
The web app SHALL save the whole list with one "Save" action.

#### Scenario: Save
- **WHEN** the user saves a valid list
- **THEN** the page confirms it, and the same rows are shown after a reload

#### Scenario: Invalid row
- **WHEN** a row has no name or a size outside its type's range
- **THEN** the row shows an error and nothing is saved

#### Scenario: Failed save
- **WHEN** the request fails
- **THEN** an error is shown and the rows stay as entered

### Requirement: Discounts for staff
The web app SHALL NOT show the Discounts page to an `EMPLOYEE`.

#### Scenario: Employee opens the page
- **WHEN** an `EMPLOYEE` opens the address of the page
- **THEN** the page says that they have no access
