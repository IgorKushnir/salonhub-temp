# client-deletion Specification

## Purpose

Defines how a business deletes a client and what stays of the client's visits.

### Story

An owner or manager deletes a client who asked for it or was added by mistake. A client without visits is gone completely. Otherwise only the personal data is removed: past visits stay in the lists and revenue reports, with "Deleted client" in place of the name.

Upcoming visits must be finished or cancelled first, because the business could no longer reach the client.

Related parts:

- [Client records](../clients/spec.md)
- [Client listing](../client-listing/spec.md)
- [Client details](../client-preview/spec.md)
- [Appointment creation](../../appointment/appointments/spec.md)

### Technical details

- `Without appointments`: The record is removed.
- `With past appointments only`: The record is anonymized: name replaced, contacts, note and link to the account cleared, and messages about the visits removed.
- `With an upcoming appointment`: Refused.

## Requirements

### Requirement: Client history preserved
The system SHALL keep a client record while appointments reference it. Deleting such a client MUST remove their name, phone, email, note and link to an account, and keep the appointments.

#### Scenario: Delete with history
- **WHEN** a client with past appointments is deleted
- **THEN** the appointments still show a client name, which is "Deleted client" in the language of the page

#### Scenario: Messages about the visits
- **WHEN** a client with sent or cancelled reminders is deleted
- **THEN** these messages are removed too, because they contain the name and the phone or email

#### Scenario: Contacts are free again
- **WHEN** a new client with the phone of a deleted one is added
- **THEN** a new record is created, without the old visits

### Requirement: Delete a client through the API
The system SHALL let only the `OWNER` and `MANAGER` delete a client. A client without appointments MUST be removed completely.

#### Scenario: Client without visits
- **WHEN** a manager deletes a client without appointments
- **THEN** the response is 204 and no record of the client remains

#### Scenario: Employee role
- **WHEN** an `EMPLOYEE` deletes a client
- **THEN** the response is 403 and nothing changes

#### Scenario: Account of the client
- **WHEN** the deleted client is linked to a user account
- **THEN** the account stays

### Requirement: Upcoming visits of a client
The system SHALL refuse to delete a client who has a scheduled appointment in the future, because the business could no longer reach them.

#### Scenario: Visit tomorrow
- **WHEN** a manager deletes a client with a visit scheduled for tomorrow
- **THEN** the response is 409 with code `APPOINTMENTS_IN_THE_WAY`, lists this visit, and nothing changes

### Requirement: Deleted client is unreachable
The system SHALL treat a deleted client as not existing in the list, the search, new visits and every request that addresses them.

#### Scenario: Opened again
- **WHEN** a manager requests, edits or deletes a deleted client
- **THEN** the response is 404

### Requirement: Confirm the deletion of a client
The web app SHALL ask for confirmation before deleting a client, name them, and say that their data is removed for good and past visits stay.

#### Scenario: Cancel
- **WHEN** the user cancels the confirmation
- **THEN** no request is sent

#### Scenario: Confirm
- **WHEN** the user confirms
- **THEN** the list of clients opens without the deleted one

#### Scenario: Visits in the way
- **WHEN** the server answers `APPOINTMENTS_IN_THE_WAY`
- **THEN** the page shows how many visits must be finished or cancelled first and the date of the nearest one
