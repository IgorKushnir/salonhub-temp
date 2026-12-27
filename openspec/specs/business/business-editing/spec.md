# business-editing Specification

## Purpose

Defines which business fields the owner can change and the booking rules they control.

### Story

The owner (or a manager) updates the type, public profile, contact details and booking rules. Type, profile and contacts are on one page; booking rules have [their own](../booking-settings/spec.md). Employees can read a business but not change it, and to everyone else it looks as if it does not exist. The pages offer only what the role of the user allows.

A salon can become a solo master and back. A solo master provides the services personally, so the owner becomes bookable.

An admin has approved the name, description and main category of a public business. Changing one of them sends the business back for approval, and clients do not see it until then, so the page warns first. All other changes are public at once.

Booking rules decide how soon before the start a client may book, and how far ahead.

Related parts:

- [Business creation](../businesses/spec.md)
- [Business home page](../business-home/spec.md)
- [Booking settings](../booking-settings/spec.md)
- [Location editing](../../location/location-editing/spec.md)
- [Working hours](../../working-hour/working-hours/spec.md)
- [Business publication status](../business-status/spec.md)
- [Sending a business for approval](../business-submission/spec.md)
- [Employee editing and permissions](../../employee/employee-editing/spec.md)

### Technical details

- `type`: `SALON` or `MASTER`; can change in any status.
- `name, description, category_id`: Can change in any status; a new value sends a `PUBLISHED` business back for approval.
- `phones, social_links`: Free to change, without a new approval.
- `slug`: Can change while `DRAFT`; after publishing a change keeps the old slug as a redirect (future) and must stay unique.
- `booking_min_lead_minutes`: Earliest bookable moment is now plus this many minutes.
- `booking_max_horizon_days`: Latest bookable moment is now plus this many days.
- `timezone`: IANA timezone.
- `owner_id, status, currency, rating_avg, reviews_count`: Not editable through the update contract.

## Requirements

### Requirement: Editable fields
The system SHALL allow updating type, profile, contact, booking settings and timezone, and MUST reject changes to owner, status, currency and rating aggregates through the update contract.

#### Scenario: Change description
- **WHEN** an owner updates the description
- **THEN** the new text is saved

#### Scenario: Read-only field
- **WHEN** an update payload contains `rating_avg`
- **THEN** validation fails

### Requirement: Booking settings
The system SHALL hold `booking_min_lead_minutes` (integer ≥ 0, default 60) and `booking_max_horizon_days` (integer 1–365, default 60). Online booking MUST NOT accept a start earlier than now plus lead time or later than now plus the horizon.

#### Scenario: Too soon
- **WHEN** lead time is 60 minutes and a client books a slot starting in 30 minutes
- **THEN** the booking is rejected

#### Scenario: Too far ahead
- **WHEN** horizon is 60 days and a client books a slot 90 days away
- **THEN** the booking is rejected

#### Scenario: Out of range
- **WHEN** the horizon is 400 days
- **THEN** validation fails

### Requirement: Change the business type
The system SHALL let the `OWNER` and `MANAGER` change a business between `SALON` and `MASTER` in any status. A business that becomes `MASTER` MUST get its owner as a bookable employee. Staff, procedures, clients and appointments MUST stay unchanged otherwise.

#### Scenario: Salon becomes solo master
- **WHEN** the type changes from `SALON` to `MASTER` and the owner is not bookable
- **THEN** the type is saved and the owner becomes bookable

#### Scenario: Solo master becomes salon
- **WHEN** the type changes from `MASTER` to `SALON`
- **THEN** the type is saved and the owner stays bookable

#### Scenario: Salon with staff
- **WHEN** a salon with other employees becomes `MASTER`
- **THEN** the employees and their appointments stay as they were

#### Scenario: Unknown type
- **WHEN** the type is `STUDIO`
- **THEN** validation fails and nothing changes

### Requirement: Access to a business
The system SHALL let the `OWNER` and `MANAGER` of a business read and edit it, its location and its working hours. An `EMPLOYEE` MUST only read them. To anyone else the business MUST look as if it does not exist.

#### Scenario: Owner reads a draft
- **WHEN** the owner requests their `DRAFT` business by id
- **THEN** the business is returned with its location and working hours

#### Scenario: Manager edits
- **WHEN** a `MANAGER` changes the description
- **THEN** the change is saved

#### Scenario: Employee edits
- **WHEN** an `EMPLOYEE` changes the description
- **THEN** the response is 403 and nothing changes

#### Scenario: Stranger
- **WHEN** a signed-in user who does not work in the business requests it by id
- **THEN** the response is 404

### Requirement: Update through the API
The system SHALL save only the fields that were sent and return the updated business. A taken web address and an unavailable category MUST be refused with the same codes as at creation.

#### Scenario: Partial update
- **WHEN** only `name` is sent
- **THEN** the other fields keep their values

#### Scenario: Clear the description
- **WHEN** `description` is sent as null
- **THEN** the stored description is removed

#### Scenario: Taken address
- **WHEN** the new slug belongs to another business
- **THEN** the response is 409 with code `SLUG_TAKEN` and nothing changes

#### Scenario: Current category became inactive
- **WHEN** the owner saves other fields while the category they already have is inactive
- **THEN** the update is accepted

### Requirement: Info page
The web app SHALL let the user edit type, name, description, web address, main category, phones and social links on one page.

#### Scenario: Save changes
- **WHEN** the user changes the name and saves
- **THEN** the page confirms it, and the new name is still shown after a reload

#### Scenario: Change the type
- **WHEN** the user chooses "Solo master" instead of "Salon" and saves
- **THEN** the page confirms it, and the new type is shown after a reload and in the list of businesses

#### Scenario: Hint about booking
- **WHEN** the user chooses "Solo master" for a salon
- **THEN** a hint says that clients will be able to book the owner

#### Scenario: Phones
- **WHEN** the user adds two phones, removes the first and saves
- **THEN** only the second phone is stored

#### Scenario: Incomplete phone
- **WHEN** a phone row is not complete
- **THEN** an error is shown at that row and no request is sent

#### Scenario: Empty social link
- **WHEN** the user clears the Instagram address and saves
- **THEN** the business has no Instagram link

#### Scenario: Failed save
- **WHEN** the request fails
- **THEN** an error is shown and the entered values stay in the form

### Requirement: Pages follow the role
The web app SHALL offer only actions that the role of the user allows. Deleting the business MUST be offered only to the `OWNER`; editing the business, procedures and employees only to the `OWNER` and `MANAGER`.

#### Scenario: Employee on the home page
- **WHEN** an `EMPLOYEE` opens the home page of the business
- **THEN** it shows the cards of procedures and employees, without the info, location and working hours cards and without deletion

#### Scenario: Employee on the procedures page
- **WHEN** an `EMPLOYEE` opens the procedures
- **THEN** the list is shown without buttons to create, edit or delete

#### Scenario: Manager on the home page
- **WHEN** a `MANAGER` opens the home page
- **THEN** all cards are shown and deleting the business is not offered

#### Scenario: Address typed by hand
- **WHEN** an `EMPLOYEE` opens the address of a page for creating a procedure
- **THEN** the page says that they have no access and links to the home page of the business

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
