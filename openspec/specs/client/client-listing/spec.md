# client-listing Specification

## Purpose

Defines the list of clients of a business and how to find a client in it.

### Story

An owner or manager opens "Clients" to find a person who is calling or to add a new contact. They type a part of the name, phone or email, and the list shows who matches. Each row shows the contacts and the latest visit and leads to the page of the client.

Employees do not see the list. They see the name and phone of a client on their own visits.

Related parts:

- [Client creation](../clients/spec.md)
- [Client details](../client-preview/spec.md)
- [Client deletion](../client-deletion/spec.md)

### Technical details

- `Name`: first and last name.
- `Email, phone`: when known.
- `Latest visit`: date and time of the latest visit that is not cancelled, upcoming ones included, in the time zone of the business.
- `Order`: by first name, then last name.

## Requirements

### Requirement: List of clients
The system SHALL give the `OWNER` and `MANAGER` the clients of the business in pages, ordered by name, with their latest visit. Deleted clients MUST NOT appear.

#### Scenario: Latest visit
- **WHEN** a client has a visit last week, one next week and a cancelled one next month
- **THEN** the latest visit is the one next week

#### Scenario: No visits
- **WHEN** a client has no visits
- **THEN** they are in the list without a latest visit

#### Scenario: Employee role
- **WHEN** an `EMPLOYEE` requests the list
- **THEN** the response is 403

#### Scenario: Stranger
- **WHEN** a signed-in user who does not work in the business requests the list
- **THEN** the response is 404

### Requirement: Search for a client
The system SHALL find clients by a part of the full name, the phone or the email, regardless of letter case. Spaces, brackets and hyphens in a typed phone MUST NOT matter.

#### Scenario: Part of a name
- **WHEN** the search is `ков`
- **THEN** a client with the last name `Коваль` is found

#### Scenario: First and last name
- **WHEN** the search is `Анна Коваль`
- **THEN** the client with this first and last name is found

#### Scenario: Local phone format
- **WHEN** the search is `(050) 123 45`
- **THEN** a client with the phone `+380501234567` is found

#### Scenario: Special characters
- **WHEN** the search is `%`
- **THEN** only clients whose data contains this character are found

### Requirement: Clients page
The web app SHALL show the clients with the fields above, a search field and a button to add one. It MUST be reachable from a card on the business home page, which is shown only to the `OWNER` and `MANAGER`.

#### Scenario: Open a client
- **WHEN** the user chooses a row
- **THEN** the page of this client opens

#### Scenario: Nothing found
- **WHEN** no client matches the search
- **THEN** the page says so and offers to add a client

#### Scenario: No clients
- **WHEN** the business has no clients
- **THEN** the page explains that they appear with the first visit or can be added by hand

#### Scenario: More clients
- **WHEN** there are more clients than fit on one page
- **THEN** the rest can be loaded from the page

#### Scenario: Address typed by an employee
- **WHEN** an `EMPLOYEE` opens the address of this page
- **THEN** the page says that they have no access and links to the home page of the business

#### Scenario: Small screen
- **WHEN** the page is opened at a width of 375 pixels
- **THEN** each client is shown as a card and nothing scrolls sideways

#### Scenario: Loading fails
- **WHEN** the list cannot be loaded
- **THEN** an error with a way to try again is shown
