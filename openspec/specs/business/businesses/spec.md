# businesses Specification

## Purpose

Defines how an owner creates a business (a salon or a solo master) and what a business record contains.

### Story

A user creates a business to appear on SalonHub. They choose whether it is a salon (with a team) or a solo master, give it a name and a web address (slug), and pick a category. The business starts as a draft that only the owner and staff can see. Clients see it after SalonHub has approved it.

The web address is suggested from the name and can be changed. It must not belong to another business. After creation the home page of the business opens, where the owner fills in the rest.

One user can own several businesses, for example two salons. Each business is separate: its own staff, procedures and clients.

Related parts:

- [Business home page](../business-home/spec.md)
- [Business editing](../business-editing/spec.md)
- [Business deletion](../business-deletion/spec.md)
- [Business publication status](../business-status/spec.md)
- [Sending a business for approval](../business-submission/spec.md)
- [Business details](../business-preview/spec.md)
- [Business listing and public visibility](../business-listing/spec.md)
- [Business location](../../location/locations/spec.md)
- [Business working hours](../../working-hour/working-hours/spec.md)

### Technical details

- `id`: UUID.
- `owner_id`: The user who owns the business; one user may own many businesses.
- `type`: `SALON` or `MASTER`.
- `name`: Public name.
- `slug`: Lowercase letters, digits and hyphens; used in URLs. Unique among businesses that are not deleted.
- `description`: Optional text.
- `category_id`: Main category from the catalog; must be active when it is chosen.
- `status`: Starts as `DRAFT`.
- `currency`: ISO 4217 code, default `UAH`; only supported currencies are accepted (now `UAH`).
- `timezone`: IANA timezone, default `Europe/Kyiv`.
- `phones`: List of E.164 numbers with optional label.
- `social_links`: Map of `instagram`, `facebook`, `tiktok`, `website` to absolute URLs.
- `booking_min_lead_minutes`: Integer ≥ 0, default 60.
- `booking_max_horizon_days`: Integer 1–365, default 60.
- `rating_avg / reviews_count`: Read-only aggregates from published reviews.
- `deleted_at`: Set when a business with history is deleted; empty otherwise.

## Requirements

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

### Requirement: Owner with several businesses
The system SHALL allow one user to own any number of businesses. Each business has exactly one owner, and its staff, procedures and clients are independent of the owner's other businesses.

#### Scenario: Second business
- **WHEN** a user who already owns a salon creates another business
- **THEN** both exist and appear in that user's list of businesses

#### Scenario: Separate data
- **WHEN** the user adds a client in one business
- **THEN** that client is not visible in the other business

### Requirement: Business currency
The system SHALL store an ISO 4217 currency code on each business. Only currencies in the supported list are accepted, which currently contains `UAH` only, and the default is `UAH`.

#### Scenario: Default
- **WHEN** a business is created without a currency
- **THEN** its currency is `UAH`

#### Scenario: Unsupported currency
- **WHEN** a business is created with currency `USD`
- **THEN** validation fails

### Requirement: Business timezone
The system SHALL store an IANA timezone for each business (default `Europe/Kyiv`) and interpret working hours, shifts and time-of-day values in that zone when converting to instants.

#### Scenario: Invalid timezone
- **WHEN** the timezone is `Mars/Base`
- **THEN** validation fails

#### Scenario: Local time to instant
- **WHEN** a slot at 10:00 is booked for a Kyiv business
- **THEN** `starts_at` is the UTC instant of 10:00 Kyiv time on that date

### Requirement: Phones and social links
The system SHALL store business phones as E.164 numbers with an optional label, and social links as a map of known networks to absolute URLs.

#### Scenario: Bad URL
- **WHEN** a social link value is `instagram.com/anna` without scheme
- **THEN** validation fails

#### Scenario: Bad phone
- **WHEN** a phone is `12345`
- **THEN** validation fails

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

### Requirement: Approval explained at creation
The creation page SHALL say that a new business is not public until SalonHub has approved it. After creation the home page of the business MUST show the steps that lead to approval.

#### Scenario: First business
- **WHEN** a user opens the creation page
- **THEN** it says that SalonHub checks the business before clients see it

#### Scenario: After creation
- **WHEN** the user has created a business
- **THEN** its home page shows it as a draft and lists location, working hours and a procedure as still missing
