# clients Specification

## Purpose

Defines the per-business client (CRM) record and how it is created.

### Story

Each business keeps its own list of clients. Staff add clients by hand, and online bookings create or reuse a client automatically. The same person has a separate record in each business.

Related parts:

- [Client details](../client-preview/spec.md)
- [Client deletion](../client-deletion/spec.md)
- [Appointment creation](../../appointment/appointments/spec.md)
- [User registration](../../user/users/spec.md)

### Technical details

- `business_id`: The business that owns the record.
- `user_id`: Optional linked account.
- `name`: Required.
- `phone`: Optional E.164, unique per business.
- `email`: Optional, unique per business.
- `notes`: Private staff notes.

## Requirements

### Requirement: Client record
The system SHALL define a client with business, optional user, name, phone, email and notes. A client belongs to exactly one business, and each business MUST have its own record for the same person.

#### Scenario: Same person, two businesses
- **WHEN** one user books at two businesses
- **THEN** two separate client records exist, one per business

### Requirement: Contact uniqueness per business
The system SHALL keep phone unique per business when present and email unique per business when present, and a name MUST be set.

#### Scenario: Duplicate phone
- **WHEN** a business adds a second client with an existing phone
- **THEN** the operation is rejected as a conflict

#### Scenario: Missing name
- **WHEN** a client has no name
- **THEN** validation fails

### Requirement: Link on online booking
The system SHALL, on an online booking by a signed-in user, reuse the business's client linked to that user, otherwise match by phone or email, otherwise create a new client linked to the user.

#### Scenario: First online booking
- **WHEN** a new user books online
- **THEN** a client is created for that business with the user linked
