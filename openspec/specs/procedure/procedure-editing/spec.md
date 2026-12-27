# procedure-editing Specification

## Purpose

Defines how a business changes a procedure and how that affects existing bookings.

### Story

Prices and durations change. An owner or manager edits a procedure; existing appointments keep what they were booked with.

A procedure can wait for a category or group that the business suggested. Its page shows the suggestion as the choice. The user can choose a real group instead, and then a later answer does not move the procedure. If the suggestion was rejected, the page shows the reason until the procedure is saved.

A procedure can be switched off for a while instead of being deleted. Clients can no longer book it online, upcoming visits stay, and it can be switched on again with the same settings.

Related parts:

- [Procedure creation](../procedures/spec.md)
- [Catalog suggestions](../../catalog-suggestion/catalog-suggestions/spec.md)
- [Procedure deletion](../procedure-deletion/spec.md)
- [Employee procedures](../../employee-procedure/employee-procedures/spec.md)
- [Appointment creation](../../appointment/appointments/spec.md)

### Technical details

- `name, group_id, duration_min, buffer_after_min, price, price_type, online_booking`: Editable with the same rules as creation.
- `suggestion_id`: A suggestion instead of `group_id`, never both in one edit. Sending `group_id` clears it.
- `employee_ids`: The whole set of performers; replaces the previous one.
- `status`: `ACTIVE`↔`INACTIVE`, at any time.
- `business_id`: Immutable.

## Requirements

### Requirement: Rules for edits
The system SHALL apply the creation rules to edits, and an edit MUST NOT change existing appointments.

#### Scenario: Price changes later
- **WHEN** a procedure price changes after a booking
- **THEN** the existing appointment keeps its original price

#### Scenario: Current group became inactive
- **WHEN** other fields are saved while the group the procedure already has is inactive
- **THEN** the edit is accepted

### Requirement: Update a procedure through the API
The system SHALL let the `OWNER` and `MANAGER` change any field of a procedure except its business. Only the fields that were sent MUST change.

#### Scenario: Partial update
- **WHEN** only `name` is sent
- **THEN** the other fields and the performers keep their values

#### Scenario: Employee role
- **WHEN** an `EMPLOYEE` edits a procedure
- **THEN** the response is 403 and nothing changes

#### Scenario: Procedure of another business
- **WHEN** the procedure does not belong to the business in the address
- **THEN** the response is 404

### Requirement: Switch a procedure off and on
The system SHALL let the `OWNER` and `MANAGER` switch a procedure between `ACTIVE` and `INACTIVE` at any time. Existing appointments MUST stay.

#### Scenario: Switched off
- **WHEN** a procedure with an upcoming appointment is switched off
- **THEN** clients can no longer book it online and the appointment stays scheduled

#### Scenario: Switched on again
- **WHEN** an inactive procedure is switched on
- **THEN** it has the same performers and price as before

### Requirement: Procedure edit page
The web app SHALL provide a page with the fields of the creation page filled with the stored values, and a switch for active or inactive.

#### Scenario: Save changes
- **WHEN** the user changes the duration and saves
- **THEN** the page confirms it, and the new duration is still shown after a reload

#### Scenario: Unusual duration
- **WHEN** the stored duration is not among the offered values, for example 47 minutes
- **THEN** it is still shown and kept

#### Scenario: Inactive performer
- **WHEN** an inactive employee performs the procedure
- **THEN** they are listed with a mark and stay chosen until the user removes them

#### Scenario: Failed save
- **WHEN** the request fails
- **THEN** an error is shown and the entered values stay in the form

### Requirement: Change the group while a suggestion waits
The system SHALL let the `OWNER` and `MANAGER` choose a group or a suggestion for an existing procedure, but not both in one edit. Choosing a group MUST remove the link, so that a later answer does not move the procedure. An edit without either MUST keep both the group and the link.

#### Scenario: Own choice wins
- **WHEN** the owner chooses the group `manicure` while the suggestion waits, and an admin approves it later
- **THEN** the procedure stays in `manicure`

#### Scenario: Keep "Other"
- **WHEN** the current group "Other" is sent as the group
- **THEN** the procedure stays there and the link is removed

#### Scenario: Other fields
- **WHEN** only the price is changed while the suggestion waits
- **THEN** the procedure is still linked and moves after an approval

#### Scenario: Link an existing procedure
- **WHEN** the owner chooses a waiting suggestion for a procedure in the group `manicure`
- **THEN** it moves to the matching "Other" and is linked

#### Scenario: Page opened before the answer
- **WHEN** the page is saved with a suggestion that was approved after the page was opened
- **THEN** the procedure is in the result and is not linked

#### Scenario: Both sent
- **WHEN** an edit has both a group and a suggestion
- **THEN** validation fails

### Requirement: Suggestion on the edit page
The edit page SHALL show a waiting suggestion as the chosen category or group. After a rejection it MUST show the suggested name with the reason, and the real group as chosen.

#### Scenario: Waiting
- **WHEN** the user opens a procedure that waits for a suggested group
- **THEN** the group field shows the suggested name, marked as waiting for approval

#### Scenario: Rejected
- **WHEN** the user opens a procedure whose suggestion was rejected
- **THEN** the page shows the reason, "Other" is chosen, and another group can be chosen

#### Scenario: Saved after a rejection
- **WHEN** the user saves this page, with "Other" or another group
- **THEN** the notice about the rejection is not shown again
