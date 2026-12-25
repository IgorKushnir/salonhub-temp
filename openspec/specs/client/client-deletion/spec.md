# client-deletion Specification

## Purpose

Defines what happens when a business removes a client that has history.

### Story

Removing a client must not break past appointments or revenue reports.

Related parts:

- [Client records](../clients/spec.md)
- [Appointment creation](../../appointment/appointments/spec.md)

### Technical details

- `Delete`: Refused when appointments exist, or the record is anonymized (name kept as "Deleted client", contacts cleared).

## Requirements

### Requirement: Client history preserved
The system SHALL keep a client record while appointments reference it, and deletion MUST be refused or anonymize the record when appointments exist.

#### Scenario: Delete with history
- **WHEN** a client with past appointments is deleted
- **THEN** the appointments still show a client name
