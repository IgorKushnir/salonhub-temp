# Spec Delta

## ADDED Requirements

### Requirement: Save and remove over the API
The system SHALL let a signed-in user save a business, remove it and ask whether they have saved it. Each request MUST concern only the user's own favorites.

#### Scenario: Save and ask
- **WHEN** a user saves a published business and then asks for its state
- **THEN** it is reported as saved, and for another user as not saved

#### Scenario: Not signed in
- **WHEN** any of these requests is sent without an access token
- **THEN** the response is 401

#### Scenario: Business not public
- **WHEN** a user saves a `HIDDEN` business
- **THEN** the response is 409 with code `BUSINESS_NOT_PUBLISHED`

#### Scenario: Unknown business
- **WHEN** a user saves a business that does not exist
- **THEN** the response is 404

### Requirement: Heart on the public page
The web app SHALL show a heart on the public page of a business that tells whether it is saved, and saves or removes it. The state MUST NOT be part of the HTML sent by the server.

#### Scenario: Save
- **WHEN** a signed-in user chooses the empty heart
- **THEN** it is filled at once and is still filled after a reload

#### Scenario: Remove
- **WHEN** the user chooses the filled heart
- **THEN** it is empty and the business is no longer a favorite

#### Scenario: Visitor
- **WHEN** a visitor chooses the heart
- **THEN** login opens, and after signing in the same business page opens, where the business can be saved

#### Scenario: Request fails
- **WHEN** saving fails
- **THEN** the heart returns to its earlier state and an error is shown

#### Scenario: Logout
- **WHEN** a user with a saved business logs out and opens its page
- **THEN** the heart is empty

#### Scenario: Screen reader
- **WHEN** a screen reader reads the heart
- **THEN** its name and its state, saved or not, are announced
