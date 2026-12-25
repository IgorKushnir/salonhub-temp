# employee-procedures Specification

## Purpose

Defines which procedures each employee performs and any personal price or duration.

### Story

Not everyone does everything. A manager assigns procedures to each employee and may set a personal price or duration (for example a senior stylist charges more).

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
