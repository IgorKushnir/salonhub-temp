# client-editing Specification

## Purpose

Defines how owners and managers change the name, contacts and private note of a client.

### Story

A client gets a new number, or was written down in a hurry without a last name. An owner or manager opens the page of the client and corrects the data. Reminders for upcoming visits then go to the new contact.

These are the notes of the business. Changing them does not change the account of the person in SalonHub.

Related parts:

- [Client creation](../clients/spec.md)
- [Client details](../client-preview/spec.md)
- [Reminder scheduling](../../notification/notification-scheduling/spec.md)

### Technical details

- `first_name`: can change, never empty.
- `last_name, phone, email, notes`: can change or be cleared.
- `business, user`: never change here.

## Requirements

### Requirement: Update a client through the API
The system SHALL let the `OWNER` and `MANAGER` change a client and save only the fields that were sent. A taken phone or email MUST be refused with the same codes as at creation.

#### Scenario: Partial update
- **WHEN** only `phone` is sent
- **THEN** the other fields keep their values

#### Scenario: Clear the email
- **WHEN** `email` is sent as null
- **THEN** the stored email is removed

#### Scenario: Taken phone
- **WHEN** the new phone belongs to another client of the business
- **THEN** the response is 409 with code `CLIENT_PHONE_TAKEN` and nothing changes

#### Scenario: Employee role
- **WHEN** an `EMPLOYEE` changes a client
- **THEN** the response is 403 and nothing changes

#### Scenario: Linked account
- **WHEN** the first name of a client with an account is changed
- **THEN** the name in the account stays

### Requirement: Reminders follow the contacts
The system SHALL plan the reminders of upcoming visits again when the phone or email of the client changes.

#### Scenario: New phone
- **WHEN** a client with a visit tomorrow and a pending SMS reminder gets a new phone
- **THEN** the reminder is sent only to the new phone

### Requirement: Edit client page
The web app SHALL provide a page with the fields of the creation page filled with the stored values, reachable from the page of the client.

#### Scenario: Save changes
- **WHEN** the user changes the last name and saves
- **THEN** the page of the client opens with the new name

#### Scenario: Failed save
- **WHEN** the request fails
- **THEN** an error is shown and the entered values stay
