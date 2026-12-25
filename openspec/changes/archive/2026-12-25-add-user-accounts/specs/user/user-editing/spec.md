# Spec Delta

## MODIFIED Requirements

### Requirement: Editable fields
The system SHALL allow a user to update only first name, last name, birthday, news subscription, avatar and locale directly, and MUST reject changes to id, created_at and password_hash through the profile contract.

#### Scenario: Change locale
- **WHEN** a user switches locale from `en` to `ua`
- **THEN** later notifications to that user use Ukrainian

#### Scenario: Immutable field
- **WHEN** an update payload contains `id`
- **THEN** validation fails

#### Scenario: Contact in a profile update
- **WHEN** an update payload contains `email` or `phone`
- **THEN** validation fails and nothing changes

#### Scenario: Clear the birthday
- **WHEN** a user sets the birthday to empty
- **THEN** the stored birthday is removed

#### Scenario: Partial update
- **WHEN** a user sends only `first_name`
- **THEN** the other fields keep their values and the response is the full updated profile

#### Scenario: Someone else's avatar
- **WHEN** a user sets `avatar` to an image that is not their own avatar
- **THEN** the update is rejected

## ADDED Requirements

### Requirement: Editing on the profile page
The web app SHALL let a signed-in user edit first name, last name, birthday, news subscription and language on the profile page. Email and phone MUST be shown read-only until contact verification is available.

#### Scenario: Save changes
- **WHEN** the user changes the first name and saves
- **THEN** the page confirms it, and the new name is still shown after a reload

#### Scenario: Read-only contacts
- **WHEN** the profile page is shown
- **THEN** email and phone cannot be edited and a hint says that changing them is not available yet

#### Scenario: Failed save
- **WHEN** the request fails
- **THEN** an error is shown and the entered values stay in the form
