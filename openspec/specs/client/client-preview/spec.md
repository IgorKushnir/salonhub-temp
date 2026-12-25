# client-preview Specification

## Purpose

Defines what staff and clients can see about a client record.

### Story

Staff open a client to see contact details, notes and appointment history. Notes are private: the client never sees them.

Related parts:

- [Client records](../clients/spec.md)
- [User preview](../../user/user-preview/spec.md)

### Technical details

- `staff view`: All fields plus appointment history.
- `client view`: Own appointments only, no notes.

## Requirements

### Requirement: Private notes
The system SHALL show client notes only to that business's staff.

#### Scenario: Client views own booking
- **WHEN** a user views their appointment
- **THEN** the response contains no business notes
