# client-preview Specification

## Purpose

Defines what staff and clients can see about a client record.

### Story

Owners and managers open a client to see contact details, the private note, the numbers of visits, and the upcoming and past visits. From here they record a new visit for the client, edit the data or delete the record. Notes are private: neither the client nor employees see them. Employees see only the name and phone of the client on their own visits.

Related parts:

- [Client records](../clients/spec.md)
- [Client listing](../client-listing/spec.md)
- [Client editing](../client-editing/spec.md)
- [Client deletion](../client-deletion/spec.md)
- [Appointment creation](../../appointment/appointments/spec.md)
- [User preview](../../user/user-preview/spec.md)

### Technical details

- `owner and manager view`: All fields, the numbers of visits, and the visits themselves as a separate list.
- `employee view`: Name and phone, only on their own visits.
- `client view`: Own appointments only, no notes.

## Requirements

### Requirement: Private notes
The system SHALL show client notes only to the `OWNER` and `MANAGER` of that business.

#### Scenario: Client views own booking
- **WHEN** a user views their appointment
- **THEN** the response contains no business notes

#### Scenario: Employee opens their visit
- **WHEN** an `EMPLOYEE` opens a visit they perform
- **THEN** they see the name and phone of the client, without the note

### Requirement: Read a client
The system SHALL return a client with the numbers of their visits to the `OWNER` and `MANAGER` of the business. The numbers are: upcoming, completed, cancelled, no-show and all.

#### Scenario: Numbers of visits
- **WHEN** a client has one visit tomorrow, two completed and one cancelled
- **THEN** the numbers are 1 upcoming, 2 completed, 1 cancelled, 0 no-show and 4 in total

#### Scenario: Not finished in time
- **WHEN** a scheduled visit has started but nobody has set its result
- **THEN** it counts only in the total

#### Scenario: Employee role
- **WHEN** an `EMPLOYEE` requests a client
- **THEN** the response is 403

#### Scenario: Client of another business
- **WHEN** the client does not belong to the business in the address
- **THEN** the response is 404

### Requirement: Client page
The web app SHALL show the contacts and numbers of visits of a client, with one tab for visits and one for the note. Visits MUST be split into upcoming and past, and can be opened as in the list of visits.

#### Scenario: Upcoming and past
- **WHEN** the client has a visit tomorrow, one last week and a cancelled one next week
- **THEN** the first is under "upcoming", the other two are under "past"

#### Scenario: Visit changed here
- **WHEN** the user cancels a visit on this page
- **THEN** the numbers and both lists are updated

#### Scenario: Edit the note
- **WHEN** the user changes the note on its tab and saves
- **THEN** the page confirms it, and the note is still shown after a reload

#### Scenario: Book again
- **WHEN** the user chooses to create a visit on this page
- **THEN** the form opens with this client already chosen

#### Scenario: Unknown client
- **WHEN** the client does not exist or was deleted
- **THEN** the page says so and links to the list of clients
