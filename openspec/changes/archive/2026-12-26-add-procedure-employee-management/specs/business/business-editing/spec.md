# Spec Delta

## ADDED Requirements

### Requirement: Pages follow the role
The web app SHALL offer only actions that the role of the user allows. Deleting the business MUST be offered only to the `OWNER`; editing the business, procedures and employees only to the `OWNER` and `MANAGER`.

#### Scenario: Employee on the home page
- **WHEN** an `EMPLOYEE` opens the home page of the business
- **THEN** it shows the cards of procedures and employees, without the info, location and working hours cards and without deletion

#### Scenario: Employee on the procedures page
- **WHEN** an `EMPLOYEE` opens the procedures
- **THEN** the list is shown without buttons to create, edit or delete

#### Scenario: Manager on the home page
- **WHEN** a `MANAGER` opens the home page
- **THEN** all cards are shown and deleting the business is not offered

#### Scenario: Address typed by hand
- **WHEN** an `EMPLOYEE` opens the address of a page for creating a procedure
- **THEN** the page says that they have no access and links to the home page of the business
