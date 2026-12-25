# employees Specification

## Purpose

Defines how people who work at a business are added and what role they have.

### Story

An owner or manager adds team members with a role: owner, manager or employee. A team member can exist without an account (the manager just records them) and can later be linked to a user through an invite.

A solo master is also an employee: the owner of a `MASTER` business is their own bookable employee.

Related parts:

- [Employee editing and permissions](../employee-editing/spec.md)
- [Employee listing](../employee-listing/spec.md)
- [Employee invites](../../employee-invite/employee-invites/spec.md)
- [Employee procedures](../../employee-procedure/employee-procedures/spec.md)

### Technical details

- `business_id`: The business.
- `user_id`: Optional linked account.
- `first_name / last_name`: Required names.
- `position`: Free-text job title.
- `role`: `OWNER`, `MANAGER` or `EMPLOYEE`.
- `phone / email`: Optional contact details.
- `start_date`: Date the person started, `YYYY-MM-DD`.
- `bookable`: Whether clients can book this person online.

## Requirements

### Requirement: Employee contract
The system SHALL define an employee with business, optional user, names, position, role, phone, email, start date and a `bookable` flag. A business MUST have exactly one `OWNER`, and a `MASTER` business MUST have its owner as a bookable employee.

#### Scenario: Two owners
- **WHEN** a second employee with role `OWNER` is added
- **THEN** the operation is rejected

#### Scenario: Employee without an account
- **WHEN** an employee has no `user_id`
- **THEN** it is valid and the employee can still be booked if bookable

#### Scenario: Solo master
- **WHEN** a `MASTER` business is created
- **THEN** its owner is created as a bookable employee
