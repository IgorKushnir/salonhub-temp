# Spec Delta

## ADDED Requirements

### Requirement: Own businesses
The system SHALL give a signed-in user the list of businesses they own, in every status, newest first and with pagination. Deleted businesses and businesses of other people MUST NOT appear in it.

#### Scenario: Several businesses
- **WHEN** a user owns a draft and a published business
- **THEN** both are returned

#### Scenario: Other owners
- **WHEN** another user has a published business
- **THEN** it is not in the list

#### Scenario: Not signed in
- **WHEN** the list is requested without a valid access token
- **THEN** the response is 401

### Requirement: My businesses page
The web app SHALL show the user's businesses with name, type, category and status, link each to its home page, and offer to create another one. The page MUST be reachable from the header for a signed-in user.

#### Scenario: No businesses
- **WHEN** a user without businesses opens the page
- **THEN** it explains that there are none yet and offers to create the first one

#### Scenario: More than one page
- **WHEN** the user owns more businesses than fit on one page
- **THEN** the rest can be loaded from the page

#### Scenario: Loading fails
- **WHEN** the list cannot be loaded
- **THEN** an error with a way to try again is shown
