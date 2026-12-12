# Spec Delta

## Purpose

Defines the per-business client (CRM) record, kept separately by each business even when the same person books with several of them.

## ADDED Requirements

### Requirement: Client record
The system SHALL define a client with business, optional user, name, phone, email and notes. A client belongs to exactly one business, and each business MUST have its own record for the same person.

#### Scenario: Same person, two businesses
- **WHEN** one user books at two businesses
- **THEN** two separate client records exist, one per business

### Requirement: Contact uniqueness per business
The system SHALL keep phone unique per business when present and email unique per business when present, and at least a name MUST be set.

#### Scenario: Duplicate phone
- **WHEN** a business adds a second client with an existing phone
- **THEN** the operation is rejected as a conflict

### Requirement: Link on online booking
The system SHALL, on an online booking by a signed-in user, reuse the business's client linked to that user, otherwise match by phone or email, otherwise create a new client linked to the user.

#### Scenario: First online booking
- **WHEN** a new user books online
- **THEN** a client is created for that business with the user linked

### Requirement: Private notes
The system SHALL show client notes only to that business's staff. Clients MUST NOT see them.

#### Scenario: Client views own booking
- **WHEN** a user views their appointment
- **THEN** the response contains no business notes

### Requirement: Client history preserved
The system SHALL keep a client record while appointments reference it, and deletion MUST be refused (or anonymize the record) when appointments exist.

#### Scenario: Delete with history
- **WHEN** a client with past appointments is deleted
- **THEN** the appointments still show a client name
