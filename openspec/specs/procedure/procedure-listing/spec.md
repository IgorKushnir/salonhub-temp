# procedure-listing Specification

## Purpose

Defines which procedures are shown to staff and which are offered to clients for online booking.

### Story

Staff see all procedures of their business. Clients see only those they can book: active, online-enabled and performed by at least one bookable employee.

Related parts:

- [Procedure creation](../procedures/spec.md)
- [Employee procedures](../../employee-procedure/employee-procedures/spec.md)

### Technical details

- `staff list`: All statuses, filter by status and group.
- `client list`: `ACTIVE` and `online_booking`, grouped by catalog group.

## Requirements

### Requirement: Online booking flag
The system SHALL offer a procedure for online booking only when `online_booking` is true, its status is `ACTIVE`, and at least one bookable employee performs it.

#### Scenario: No performer
- **WHEN** an active online procedure has no assigned bookable employee
- **THEN** it is not offered for online booking
