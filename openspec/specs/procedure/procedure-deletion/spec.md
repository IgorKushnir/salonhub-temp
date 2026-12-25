# procedure-deletion Specification

## Purpose

Defines when a procedure can be removed and when it can only be deactivated.

### Story

A procedure that was never booked can be deleted. If it has appointments, it is kept for history and the business deactivates it instead.

Related parts:

- [Procedure editing](../procedure-editing/spec.md)
- [Appointment creation](../../appointment/appointments/spec.md)

### Technical details

- `Delete`: Allowed only when no appointment references the procedure; also removes its employee assignments.
- `Deactivate`: Sets `INACTIVE`; hidden from clients and not bookable.

## Requirements

### Requirement: Delete or deactivate
The system SHALL refuse to delete a procedure referenced by appointments and MUST offer deactivation instead.

#### Scenario: Unused procedure
- **WHEN** a procedure has no appointments and is deleted
- **THEN** it and its employee assignments are removed

#### Scenario: Used procedure
- **WHEN** a procedure with appointments is deleted
- **THEN** the request is refused as a conflict
