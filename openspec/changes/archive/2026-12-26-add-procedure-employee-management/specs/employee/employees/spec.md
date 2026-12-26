# Spec Delta

## MODIFIED Requirements

### Requirement: Employee contract
The system SHALL define an employee with business, optional user, names, position, role, phone, email, start date, a `bookable` flag and an `is_active` flag. A business MUST have exactly one `OWNER`, and a `MASTER` business MUST have its owner as a bookable employee.

#### Scenario: Two owners
- **WHEN** a second employee with role `OWNER` is added
- **THEN** the operation is rejected

#### Scenario: Employee without an account
- **WHEN** an employee has no `user_id`
- **THEN** it is valid and the employee can still be booked if bookable

#### Scenario: Solo master
- **WHEN** a `MASTER` business is created
- **THEN** its owner is created as a bookable employee

#### Scenario: New employee
- **WHEN** an employee is created
- **THEN** they are active

## ADDED Requirements

### Requirement: One record per person
The system SHALL allow a user to be linked to at most one employee record in the same business, not counting deleted records. The same user MAY work in several businesses.

#### Scenario: Second record
- **WHEN** a user who already works in a business is linked to another employee of it, also at the same moment
- **THEN** the second link is refused

### Requirement: Create an employee through the API
The system SHALL let the `OWNER` and `MANAGER` create an employee together with their procedures and weekly hours. Either everything is saved or nothing.

#### Scenario: Created
- **WHEN** a manager sends a first name, last name, two procedures and five working days
- **THEN** the response is 201 with an active `EMPLOYEE` who has these procedures and hours

#### Scenario: Employee role
- **WHEN** an `EMPLOYEE` creates an employee
- **THEN** the response is 403 and nothing is created

#### Scenario: Stranger
- **WHEN** a signed-in user who does not work in the business creates an employee
- **THEN** the response is 404

#### Scenario: Foreign procedure
- **WHEN** one of the procedures belongs to another business
- **THEN** the response is 422 with code `OTHER_BUSINESS` and no employee is created

### Requirement: Employee creation page
The web app SHALL provide a page with three tabs, personal data, procedures and working hours, and one save button for all of them. After creation the page of the new employee opens.

#### Scenario: Only names
- **WHEN** the user enters only a first and a last name and saves
- **THEN** the employee is created with the role `EMPLOYEE`, online booking on and today as the start date

#### Scenario: Error on another tab
- **WHEN** the user saves from the working hours tab without a first name
- **THEN** the personal data tab opens with an error at that field and no request is sent

#### Scenario: Change tabs
- **WHEN** the user moves between the tabs before saving
- **THEN** the entered values stay

#### Scenario: Choose the role
- **WHEN** the user chooses a role
- **THEN** manager and employee are offered, each with an explanation of what they may do
