# procedure-deletion Specification

## Purpose

Defines how a procedure is deleted and what stays afterwards, so that the history of visits stays complete.

### Story

An owner or manager can delete a procedure at any time, after a confirmation. If it was never booked, it is removed completely.

If there are appointments, they are part of the history of clients. The procedure is then marked as deleted: it disappears from every list and cannot be booked or restored, while its visits, also upcoming ones, stay and still show its name.

To stop offering a procedure for a while, the business switches it off instead.

Related parts:

- [Procedure creation](../procedures/spec.md)
- [Procedure editing](../procedure-editing/spec.md)
- [Employee deletion](../../employee/employee-deletion/spec.md)
- [Appointment creation](../../appointment/appointments/spec.md)

### Technical details

- `History`: At least one appointment in any status.
- `Removed without history`: The procedure with its employee assignments.
- `Kept with history`: The procedure record, no longer reachable. `deleted_at` is set and `status` becomes `INACTIVE`.

## Requirements

### Requirement: Delete a procedure
The system SHALL let only the `OWNER` and `MANAGER` of the business delete a procedure, in any status. A procedure that no appointment refers to MUST be removed completely, together with its employee assignments.

#### Scenario: Unused procedure
- **WHEN** a manager deletes a procedure without appointments
- **THEN** the response is 204 and neither it nor its assignments remain

#### Scenario: Employee role
- **WHEN** an `EMPLOYEE` deletes a procedure
- **THEN** the response is 403 and the procedure stays

#### Scenario: Procedure of another business
- **WHEN** the procedure does not belong to the business in the address
- **THEN** the response is 404

### Requirement: Keep the history of a deleted procedure
The system SHALL mark as deleted, instead of remove, a procedure that an appointment in any status refers to. Its appointments MUST stay unchanged, including upcoming ones, and still show its name.

#### Scenario: Procedure with a past visit
- **WHEN** a manager deletes a procedure that has a completed appointment
- **THEN** the response is 204 and the appointment keeps its procedure name, price and time

#### Scenario: Procedure with an upcoming visit
- **WHEN** a manager deletes a procedure that is booked for tomorrow
- **THEN** the response is 204 and the visit stays scheduled

### Requirement: Deleted procedure is unreachable
The system SHALL treat a deleted procedure as not existing in lists, online booking, assignments and every request that addresses it. It MUST NOT become active again.

#### Scenario: Opened again
- **WHEN** a manager requests, edits or deletes a deleted procedure
- **THEN** the response is 404

#### Scenario: Chosen for an employee
- **WHEN** a deleted procedure is sent in the set of an employee
- **THEN** the response is 422 with code `OTHER_BUSINESS` and nothing changes

### Requirement: Confirm the deletion of a procedure
The web app SHALL ask for confirmation before deleting a procedure, name it, and say that existing visits stay and that deletion cannot be undone.

#### Scenario: Cancel
- **WHEN** the user cancels the confirmation
- **THEN** no request is sent

#### Scenario: Confirm
- **WHEN** the user confirms
- **THEN** the procedure disappears from the list

#### Scenario: Failure
- **WHEN** the request fails
- **THEN** an error is shown and the procedure stays in the list
