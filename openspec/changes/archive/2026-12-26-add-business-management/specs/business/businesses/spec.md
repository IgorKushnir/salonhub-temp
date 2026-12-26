# Spec Delta

## MODIFIED Requirements

### Requirement: Business contract
The system SHALL define a business with id, owner, type, name, unique slug, description, category, status, currency, timezone, phones, social links, booking settings, rating aggregates and timestamps. Slug MUST be lowercase letters, digits and hyphens, and unique across all businesses that are not deleted.

#### Scenario: Valid slug
- **WHEN** a business is created with slug `nails-by-anna`
- **THEN** it passes validation

#### Scenario: Invalid slug
- **WHEN** the slug is `Nails By Anna!`
- **THEN** validation fails

#### Scenario: Duplicate slug
- **WHEN** a second business uses an existing slug
- **THEN** the operation is rejected as a conflict

#### Scenario: Slug of a deleted business
- **WHEN** a business uses the slug of a deleted business
- **THEN** it is accepted

#### Scenario: Starts as draft
- **WHEN** a business is created
- **THEN** its status is `DRAFT`

## ADDED Requirements

### Requirement: Create through the API
The system SHALL let any signed-in user create a business and become its owner. The owner MUST be taken from the session, and the category MUST be an active one.

#### Scenario: Created
- **WHEN** a signed-in user sends a type, name, slug and category
- **THEN** the response is 201 with a `DRAFT` business owned by that user

#### Scenario: Not signed in
- **WHEN** the request has no valid access token
- **THEN** the response is 401

#### Scenario: Taken address
- **WHEN** the slug belongs to another business, also when both are created at the same moment
- **THEN** the response is 409 with code `SLUG_TAKEN`

#### Scenario: Unavailable category
- **WHEN** the category does not exist or is inactive
- **THEN** the response is 422 with code `CATEGORY_NOT_AVAILABLE`

#### Scenario: Foreign owner
- **WHEN** the request contains `owner_id`
- **THEN** validation fails

### Requirement: Creation page
The web app SHALL provide a page to create a business with type, name, web address and one main category. It MUST suggest a web address from the name, transliterating Ukrainian, until the user edits the address. After creation the home page of the business opens.

#### Scenario: Suggested address
- **WHEN** the user types the name `Салон Краси Анна`
- **THEN** the web address becomes `salon-krasy-anna`

#### Scenario: Edited address
- **WHEN** the user has changed the web address and then changes the name
- **THEN** the web address stays as the user entered it

#### Scenario: Taken address on the page
- **WHEN** the server answers `SLUG_TAKEN`
- **THEN** the message appears at the web address field and the entered values stay

#### Scenario: Missing category
- **WHEN** the user submits without a category
- **THEN** an error is shown at the category and no request is sent
