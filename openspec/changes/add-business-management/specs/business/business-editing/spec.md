# Spec Delta

## ADDED Requirements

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
The web app SHALL let the user edit name, description, web address, main category, phones and social links on one page. The business type MUST be shown read-only.

#### Scenario: Save changes
- **WHEN** the user changes the name and saves
- **THEN** the page confirms it, and the new name is still shown after a reload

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
