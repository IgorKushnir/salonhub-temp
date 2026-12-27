# Spec Delta

## ADDED Requirements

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
