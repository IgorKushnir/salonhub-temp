# Spec Delta

## Purpose

Defines the people who work at a business, their roles, invitations to join, and which procedures each of them performs.

## ADDED Requirements

### Requirement: Employee contract
The system SHALL define an employee with business, optional user, first name, last name, position, role (`OWNER`, `MANAGER`, `EMPLOYEE`), phone, email, start date and a `bookable` flag. A business MUST have exactly one `OWNER`, and a `MASTER` business MUST have its owner as a bookable employee.

#### Scenario: Two owners
- **WHEN** a second employee with role `OWNER` is added
- **THEN** the operation is rejected

#### Scenario: Employee without an account
- **WHEN** an employee has no `user_id`
- **THEN** it is valid and the employee can still be booked if bookable

### Requirement: Role permissions
The system SHALL let `OWNER` and `MANAGER` manage staff, procedures and schedules, and let `EMPLOYEE` manage only their own schedule and appointments. Only `OWNER` MUST be able to change the owner role or delete the business.

#### Scenario: Employee edits another schedule
- **WHEN** an `EMPLOYEE` changes a colleague's shift
- **THEN** the request is forbidden

### Requirement: Invites
The system SHALL let managers invite an employee by email with an unguessable token and status (`PENDING`, `ACCEPTED`, `EXPIRED`, `REVOKED`). A token MUST be single-use, expire after 7 days, and accepting it MUST link the signed-in user to the employee.

#### Scenario: Accept invite
- **WHEN** a signed-in user opens a valid invite
- **THEN** the employee is linked to that user and the invite is `ACCEPTED`

#### Scenario: Reuse
- **WHEN** an accepted token is used again
- **THEN** it is rejected

#### Scenario: Expired
- **WHEN** the token is older than 7 days
- **THEN** the invite is `EXPIRED` and cannot be accepted

### Requirement: Employee procedures
The system SHALL record which procedures each employee performs, with an optional price override and optional duration override. An employee MUST only be assigned procedures of their own business, and an override replaces the procedure default for that employee only.

#### Scenario: Override price
- **WHEN** employee A has price override 1200 on a procedure priced 800
- **THEN** bookings with A use 1200 and bookings with others use 800

#### Scenario: Other business procedure
- **WHEN** an employee is assigned a procedure of another business
- **THEN** the operation is rejected

### Requirement: Bookable flag
The system SHALL exclude employees with `bookable = false` from online booking while keeping them in staff lists and manual scheduling.

#### Scenario: Not bookable
- **WHEN** a client views available employees
- **THEN** employees with `bookable = false` are not listed
