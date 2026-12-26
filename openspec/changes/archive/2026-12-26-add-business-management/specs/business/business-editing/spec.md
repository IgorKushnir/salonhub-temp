# Spec Delta

## MODIFIED Requirements

### Requirement: Editable fields
The system SHALL allow updating type, profile, contact, booking settings and timezone, and MUST reject changes to owner, status, currency and rating aggregates through the update contract.

#### Scenario: Change description
- **WHEN** an owner updates the description
- **THEN** the new text is saved

#### Scenario: Read-only field
- **WHEN** an update payload contains `rating_avg`
- **THEN** validation fails

## ADDED Requirements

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
