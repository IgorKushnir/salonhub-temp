# Spec Delta

## ADDED Requirements

### Requirement: Changes that need a new approval
The system SHALL return a `PUBLISHED` business to `PENDING_REVIEW` in the same step in which its name, description or main category gets a different value. The new values MUST NOT be public before an admin approves them.

#### Scenario: New name
- **WHEN** the owner or a manager changes the name of a public business
- **THEN** the name is saved, the business waits for approval and is absent from public lists

#### Scenario: Same value
- **WHEN** the form sends the name, description and category unchanged together with a new phone
- **THEN** the phone is saved and the business stays public

#### Scenario: Booked visits
- **WHEN** a public business with a visit tomorrow goes back to waiting
- **THEN** the visit stays scheduled

#### Scenario: Not public yet
- **WHEN** the name of a `DRAFT`, `REJECTED` or `PENDING_REVIEW` business is changed
- **THEN** its status does not change

### Requirement: Changes that do not need approval
The system SHALL publish changes of the web address, phones, social links, location, working hours, procedures and employees of a public business at once.

#### Scenario: New procedure
- **WHEN** the owner of a public business adds a procedure
- **THEN** the business stays public

### Requirement: Warning before a new approval
The info page SHALL say, before anything is saved, that the change takes the public business out of public lists until it is approved, and save only after the user confirms.

#### Scenario: Confirmed
- **WHEN** the user changes the description of a public business, saves and confirms
- **THEN** the page confirms the change and says that the business waits for approval

#### Scenario: Cancelled
- **WHEN** the user cancels the warning
- **THEN** no request is sent and the entered values stay in the form

#### Scenario: Other fields
- **WHEN** the user changes only a phone
- **THEN** it is saved without a warning
