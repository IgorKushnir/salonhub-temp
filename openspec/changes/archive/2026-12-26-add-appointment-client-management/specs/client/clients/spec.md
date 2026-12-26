# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
