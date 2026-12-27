# toast-notifications Specification

## Purpose

Defines the short messages that tell the user whether what they asked for has worked, in one place on every page.

### Story

A person presses a button that changes something: saves a form, deletes a client, marks a visit as completed, adds a business to favorites. A moment later a toast at the top right says that it worked, or why it did not. The toast stays for a few seconds, can be closed, and never covers the header.

Mistakes in what the person has typed are a different thing: they stay next to the field, so it is clear what to correct.

Related parts:

- [Email and password login](../../session/session-login/spec.md)

### Technical details

- `Position`: top right corner of the window, 96px from the top and 16px from the right; on a narrow screen it spans the width with 16px on both sides.
- `Success toast`: closes by itself after 5 seconds.
- `Error toast`: closes by itself after 8 seconds.
- `Close button`: on every toast.

## Requirements

### Requirement: Toast appearance
The web app SHALL show toasts at the top right of the window, 96px from the top, below the header and above dialogs. Several toasts MUST be stacked without covering each other.

#### Scenario: Below the header
- **WHEN** a toast appears on a page that is scrolled to the top
- **THEN** its top edge is 96px from the top of the window and the header is fully visible

#### Scenario: Over a dialog
- **WHEN** a request sent from a dialog fails
- **THEN** the toast is visible over the dialog, and closing the toast leaves the dialog open

#### Scenario: Two at once
- **WHEN** a second toast appears while the first is shown
- **THEN** both are readable

### Requirement: Toast lifetime
A toast SHALL close by itself, after 5 seconds for a success and 8 seconds for an error, and MUST have a close button. The time MUST NOT run while the pointer is on the toast or the focus is in it.

#### Scenario: Closes by itself
- **WHEN** 5 seconds pass after a success toast appeared
- **THEN** it is gone

#### Scenario: Being read
- **WHEN** the pointer stays on a toast
- **THEN** the toast stays

#### Scenario: Closed by hand
- **WHEN** the user presses the close button
- **THEN** that toast is gone and the others stay

### Requirement: Accessible announcement
The web app SHALL announce a toast to screen readers without moving the focus: a success politely, an error at once.

#### Scenario: Error announced
- **WHEN** an error toast appears while the user is typing
- **THEN** it is announced and the focus stays in the field

### Requirement: Success of a change
The web app SHALL show a success toast, in the language of the page, when a request of the user to create, change or delete something succeeds. Sign-in MUST NOT show one.

#### Scenario: Form saved
- **WHEN** the user saves the business info
- **THEN** a toast says that the changes are saved and no such line appears in the form

#### Scenario: Page left after the request
- **WHEN** the user deletes a client and the app opens the client list
- **THEN** the toast is shown on the list

#### Scenario: Successful sign-in
- **WHEN** a person signs in
- **THEN** no toast appears

### Requirement: Failure of a change
The web app SHALL show an error toast with a translated explanation when a request of the user to create, change or delete something fails, instead of an error inside the page. The entered values MUST stay.

#### Scenario: Server refuses
- **WHEN** saving a visit fails because the time is taken
- **THEN** a toast says so, the form keeps the values and has no error line of its own

#### Scenario: No connection
- **WHEN** the server cannot be reached
- **THEN** a toast says that something went wrong

#### Scenario: Visits in the way
- **WHEN** deleting an employee fails because of upcoming visits
- **THEN** the toast says how many visits there are and when the nearest one is

### Requirement: Field errors stay at the field
An error about one field SHALL be shown at that field and MUST NOT also appear as a toast, whether the app or the server has found it.

#### Scenario: Invalid value
- **WHEN** the user submits a form with an empty required field
- **THEN** the field shows its error, no request is sent and no toast appears

#### Scenario: Web address taken
- **WHEN** the server answers that the web address belongs to another business
- **THEN** the message is at the web address field and no toast appears

#### Scenario: Wrong code
- **WHEN** a guest sends a wrong confirmation code
- **THEN** the code field shows the error and no toast appears

### Requirement: Quiet requests
The web app MUST NOT show a toast for a request that the user did not ask for, or for a failure to load a page.

#### Scenario: Session renewed
- **WHEN** the app renews an expired access token
- **THEN** no toast appears

#### Scenario: List does not load
- **WHEN** loading the client list fails
- **THEN** the page offers to try again and no toast appears
