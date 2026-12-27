# clients Specification

## Purpose

Defines the per-business client (CRM) record and how it is created.

### Story

Each business keeps its own list of clients. Owners and managers add clients by hand, staff can type in a new client while recording a visit, and online bookings create or reuse a client automatically. A guest who books without an account is found by the confirmed phone, and the saved data of a known client stays as it is. The same person has a separate record in each business.

Related parts:

- [Client listing](../client-listing/spec.md)
- [Client details](../client-preview/spec.md)
- [Client editing](../client-editing/spec.md)
- [Client deletion](../client-deletion/spec.md)
- [Appointment creation](../../appointment/appointments/spec.md)
- [Booking with a phone only](../../appointment/guest-booking/spec.md)
- [User registration](../../user/users/spec.md)

### Technical details

- `business_id`: The business that owns the record.
- `user_id`: Optional linked account.
- `first_name`: Required.
- `last_name`: Optional.
- `phone`: Optional E.164, unique per business.
- `email`: Optional, unique per business regardless of letter case.
- `notes`: Private notes for owners and managers.

## Requirements

### Requirement: Client record
The system SHALL define a client with business, optional user, first name, optional last name, phone, email and notes. A client belongs to exactly one business, and each business MUST have its own record for the same person.

#### Scenario: Same person, two businesses
- **WHEN** one user books at two businesses
- **THEN** two separate client records exist, one per business

#### Scenario: Only a first name
- **WHEN** a client is created with a first name and nothing else
- **THEN** it is valid

### Requirement: Contact uniqueness per business
The system SHALL keep phone unique per business when present and email unique per business when present, regardless of letter case, and a first name MUST be set.

#### Scenario: Duplicate phone
- **WHEN** a business adds a second client with an existing phone
- **THEN** the operation is rejected as a conflict

#### Scenario: Missing name
- **WHEN** a client has no first name
- **THEN** validation fails

### Requirement: Link on online booking
The system SHALL, on an online booking by a signed-in user, reuse the business's client linked to that user, otherwise match by phone or email, otherwise create a new client linked to the user.

#### Scenario: First online booking
- **WHEN** a new user books online
- **THEN** a client is created for that business with the user linked

### Requirement: Create a client through the API
The system SHALL let the `OWNER` and `MANAGER` add a client. A contact that another client of the business already has MUST be refused with the code `CLIENT_PHONE_TAKEN` or `CLIENT_EMAIL_TAKEN` and the id of that client.

#### Scenario: New client
- **WHEN** a manager sends a first name and a phone
- **THEN** the response is 201 with the client

#### Scenario: Known phone
- **WHEN** the phone belongs to another client of this business
- **THEN** the response is 409 with code `CLIENT_PHONE_TAKEN` and the id of that client

#### Scenario: Phone known in another business
- **WHEN** the phone belongs to a client of another business only
- **THEN** the client is created

#### Scenario: Employee role
- **WHEN** an `EMPLOYEE` adds a client
- **THEN** the response is 403

#### Scenario: Stranger
- **WHEN** a signed-in user who does not work in the business adds a client to it
- **THEN** the response is 404

### Requirement: Create client page
The web app SHALL provide a page with first name, last name, phone, email and a private note. Only the first name MUST be required.

#### Scenario: Saved
- **WHEN** the user saves a valid client
- **THEN** the page of the new client opens

#### Scenario: Client exists already
- **WHEN** the server answers that the phone or email is taken
- **THEN** the error is shown at that field with a link to the existing client, and the entered values stay

#### Scenario: Incomplete phone
- **WHEN** the phone is not complete
- **THEN** an error is shown at the field and no request is sent

### Requirement: Client of a guest booking
The system SHALL, on a booking by a guest, use the client of the business with the confirmed phone, or create one with the given name and phone and without an account. Data of an existing client MUST NOT change.

#### Scenario: Unknown phone
- **WHEN** a guest books with a phone the business does not know
- **THEN** a client with this name and phone is created together with the visit

#### Scenario: Known phone
- **WHEN** the phone belongs to a client with another name
- **THEN** the visit belongs to that client, and their name and linked account stay as they are

#### Scenario: Deleted client
- **WHEN** the client who had this phone was deleted
- **THEN** a new client is created

#### Scenario: Refused booking
- **WHEN** the booking is refused
- **THEN** no client is created

#### Scenario: Guest registers later
- **WHEN** a former guest creates an account with the same phone and books in this business again
- **THEN** their existing client record is linked to the account and used

### Requirement: Simultaneous first bookings
The system SHALL keep one client per person and business, also when their first bookings arrive at the same time.

#### Scenario: Two employees at once
- **WHEN** a new user sends two bookings for different employees at the same time
- **THEN** both visits are created and belong to one client
