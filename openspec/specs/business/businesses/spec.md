# businesses Specification

## Purpose

Defines how an owner creates a business (a salon or a solo master) and what a business record contains.

### Story

A user creates a business to appear on SalonHub. They choose whether it is a salon (with a team) or a solo master, give it a name and a web address (slug), and pick a category. The business starts as a draft that only the owner and staff can see.

One user can own several businesses, for example two salons. Each business is separate: its own staff, procedures and clients.

Related parts:

- [Business editing](../business-editing/spec.md)
- [Business publication status](../business-status/spec.md)
- [Business details](../business-preview/spec.md)
- [Business listing and public visibility](../business-listing/spec.md)
- [Business location](../../location/locations/spec.md)
- [Business working hours](../../working-hour/working-hours/spec.md)

### Technical details

- `id`: UUID.
- `owner_id`: The user who owns the business; one user may own many businesses.
- `type`: `SALON` or `MASTER`.
- `name`: Public name.
- `slug`: Unique, lowercase letters, digits and hyphens; used in URLs.
- `description`: Optional text.
- `category_id`: Main category from the catalog.
- `status`: Starts as `DRAFT`.
- `currency`: ISO 4217 code, default `UAH`; only supported currencies are accepted (now `UAH`).
- `timezone`: IANA timezone, default `Europe/Kyiv`.
- `phones`: List of E.164 numbers with optional label.
- `social_links`: Map of `instagram`, `facebook`, `tiktok`, `website` to absolute URLs.
- `booking_min_lead_minutes`: Integer ≥ 0, default 60.
- `booking_max_horizon_days`: Integer 1–365, default 60.
- `rating_avg / reviews_count`: Read-only aggregates from published reviews.

## Requirements

### Requirement: Business contract
The system SHALL define a business with id, owner, type, name, unique slug, description, category, status, currency, timezone, phones, social links, booking settings, rating aggregates and timestamps. Slug MUST be lowercase letters, digits and hyphens, and unique across all businesses.

#### Scenario: Valid slug
- **WHEN** a business is created with slug `nails-by-anna`
- **THEN** it passes validation

#### Scenario: Invalid slug
- **WHEN** the slug is `Nails By Anna!`
- **THEN** validation fails

#### Scenario: Duplicate slug
- **WHEN** a second business uses an existing slug
- **THEN** the operation is rejected as a conflict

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
