# employee-listing Specification

## Purpose

Defines who sees which employees and how bookable employees are shown to clients.

### Story

Staff see everyone on the team. Clients see only people they can book.

Related parts:

- [Employee creation](../employees/spec.md)

### Technical details

- `staff list`: All employees of the business.
- `client list`: Only `bookable = true`, with name, position and avatar.

## Requirements

### Requirement: Bookable flag
The system SHALL exclude employees with `bookable = false` from online booking while keeping them in staff lists and manual scheduling.

#### Scenario: Not bookable
- **WHEN** a client views available employees
- **THEN** employees with `bookable = false` are not listed
