# employee-procedures Specification

## Purpose

Defines which procedures each employee performs and any personal price or duration.

### Story

Not everyone does everything. An owner or manager chooses the procedures on the page of an employee, or the performers on the page of a procedure. Both pages change the same data.

An employee may have a personal price or duration (for example a senior stylist charges more). There is no page for it yet, but it stays when the choice is saved again.

Related parts:

- [Employee creation](../../employee/employees/spec.md)
- [Procedure creation](../../procedure/procedures/spec.md)
- [Appointment creation](../../appointment/appointments/spec.md)

### Technical details

- `employee_id / procedure_id`: The pair; unique.
- `price`: Optional override in minor units.
- `duration_min`: Optional override in minutes.

## Requirements

### Requirement: Employee procedures
The system SHALL record which procedures each employee performs, with an optional price override and optional duration override. An employee MUST only be assigned procedures of their own business, and an override replaces the procedure default for that employee only.

#### Scenario: Override price
- **WHEN** employee A has price override 120000 on a procedure priced 80000
- **THEN** bookings with A use 120000 and bookings with others use 80000

#### Scenario: Other business procedure
- **WHEN** an employee is assigned a procedure of another business
- **THEN** the operation is rejected

#### Scenario: Duplicate assignment
- **WHEN** the same pair is assigned twice
- **THEN** the second is rejected

### Requirement: Choose the whole set
The system SHALL let the `OWNER` and `MANAGER` set all procedures of an employee, or all performers of a procedure, at once. Pairs that stay MUST keep their personal price and duration.

#### Scenario: Replace the procedures of an employee
- **WHEN** an employee performs A and B, and the set B and C is saved
- **THEN** they perform B and C, and the personal price for B is unchanged

#### Scenario: Same data from both sides
- **WHEN** an employee is added as a performer of a procedure
- **THEN** the page of the employee shows this procedure as chosen

#### Scenario: Empty set
- **WHEN** an empty set is saved for an employee
- **THEN** they perform no procedures

#### Scenario: Repeated id
- **WHEN** the same procedure appears twice in the set
- **THEN** validation fails

### Requirement: Choose procedures on the employee page
The web app SHALL let the user choose procedures of an employee from a searchable list grouped by category, choose a whole category at once, and see the chosen procedures with their price and number.

#### Scenario: Whole category
- **WHEN** the user chooses a category
- **THEN** all its procedures are chosen

#### Scenario: Clear all
- **WHEN** the user clears the choice and saves
- **THEN** the employee performs no procedures

#### Scenario: No procedures yet
- **WHEN** the business has no procedures
- **THEN** the tab explains it and links to creating one

### Requirement: Choose performers on the procedure page
The web app SHALL list the employees with name and role on the procedure pages, with a checkbox for each and one for all.

#### Scenario: All employees
- **WHEN** the user checks "All employees" and saves
- **THEN** every employee in the list performs the procedure

#### Scenario: Added later
- **WHEN** an employee is created after that
- **THEN** they do not perform the procedure until it is chosen for them
