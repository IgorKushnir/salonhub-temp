# employee-listing Specification

## Purpose

Defines who sees which employees and how bookable employees are shown to clients.

### Story

Staff see everyone on the team, active and inactive, and can filter by position and status. Owners and managers switch online booking on and off right in the list.

Clients see only people they can book.

Related parts:

- [Employee creation](../employees/spec.md)
- [Employee editing and permissions](../employee-editing/spec.md)
- [Employee deletion](../employee-deletion/spec.md)

### Technical details

- `staff list`: All employees of the business, the owner first; invites only for the owner and managers.
- `client list`: Only active employees with `bookable = true`, with name, position and avatar.

## Requirements

### Requirement: Bookable flag
The system SHALL exclude employees with `bookable = false` from online booking while keeping them in staff lists and manual scheduling. Inactive employees MUST be excluded from online booking whatever this flag says.

#### Scenario: Not bookable
- **WHEN** a client views available employees
- **THEN** employees with `bookable = false` are not listed

#### Scenario: Inactive but bookable
- **WHEN** an employee with `bookable = true` is inactive
- **THEN** they are not listed for clients

### Requirement: Staff list of employees
The system SHALL give everyone who works in a business all its employees, active and inactive, the owner first and then by name. Data about invites MUST be included only for the `OWNER` and `MANAGER`.

#### Scenario: Inactive included
- **WHEN** a business has an inactive employee
- **THEN** they are in the list, marked as inactive

#### Scenario: Employee role
- **WHEN** an `EMPLOYEE` requests the list
- **THEN** it is returned without invites

#### Scenario: Stranger
- **WHEN** a signed-in user who does not work in the business requests the list
- **THEN** the response is 404

### Requirement: Employees page
The web app SHALL show each employee with name, position, role, phone, email, status and an online booking switch. The page MUST offer filters by position and status, and be reachable from a card on the business home page that shows the number of active employees.

#### Scenario: Position filter
- **WHEN** the user opens the position filter
- **THEN** it offers each position that the employees have once, whatever the letter case

#### Scenario: Status filter
- **WHEN** the user chooses the status "inactive"
- **THEN** only inactive employees stay

#### Scenario: Switch online booking
- **WHEN** a manager switches online booking off for an employee
- **THEN** it is saved without opening the page of that employee

#### Scenario: Switch fails
- **WHEN** the request fails
- **THEN** the switch returns to its previous position and an error is shown

#### Scenario: Small screen
- **WHEN** the page is opened at a width of 375 pixels
- **THEN** each employee is shown as a card and nothing scrolls sideways

#### Scenario: Loading fails
- **WHEN** the list cannot be loaded
- **THEN** an error with a way to try again is shown
