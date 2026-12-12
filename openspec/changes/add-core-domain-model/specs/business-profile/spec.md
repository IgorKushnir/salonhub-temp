# Spec Delta

## Purpose

Defines a business (a salon or a solo master) as the unit clients discover and book, including its publication lifecycle, booking rules, working hours and the moderation audit trail.

## ADDED Requirements

### Requirement: Business contract
The system SHALL define a business with id, owner (a user), type (`SALON` or `MASTER`), name, unique slug, description, category, status, phones, social links, currency, booking settings, `rating_avg`, `reviews_count` and timestamps. Slug MUST be lowercase letters, digits and hyphens, and unique across all businesses.

#### Scenario: Valid slug
- **WHEN** a business is created with slug `nails-by-anna`
- **THEN** it passes validation

#### Scenario: Invalid slug
- **WHEN** the slug is `Nails By Anna!`
- **THEN** validation fails

#### Scenario: Duplicate slug
- **WHEN** a second business uses an existing slug
- **THEN** the operation is rejected as a conflict

### Requirement: Owner with several businesses
The system SHALL allow one user to own any number of businesses. Each business has exactly one owner, and the same user MUST be able to switch between their businesses and manage each one independently, with separate staff, procedures and clients.

#### Scenario: Second business
- **WHEN** a user who already owns a salon creates another business
- **THEN** both exist and appear in that user's list of businesses

#### Scenario: Separate data
- **WHEN** the user adds a client in one business
- **THEN** that client is not visible in the other business

### Requirement: Business status lifecycle
The system SHALL restrict business status to `DRAFT`, `PENDING_REVIEW`, `PUBLISHED`, `REJECTED` and `HIDDEN`, with these transitions only: `DRAFT→PENDING_REVIEW`, `PENDING_REVIEW→PUBLISHED`, `PENDING_REVIEW→REJECTED`, `REJECTED→PENDING_REVIEW`, `PUBLISHED→HIDDEN`, `HIDDEN→PUBLISHED`. New businesses start as `DRAFT`.

#### Scenario: Submit for review
- **WHEN** an owner submits a `DRAFT` business
- **THEN** its status becomes `PENDING_REVIEW`

#### Scenario: Illegal jump
- **WHEN** a transition `DRAFT→PUBLISHED` is requested
- **THEN** it is rejected

### Requirement: Public visibility
The system SHALL expose a business to anonymous clients (search, profile page, booking) only while its status is `PUBLISHED`. Owners and staff MUST still see it in any status.

#### Scenario: Unpublished business
- **WHEN** an anonymous client requests a `HIDDEN` business by slug
- **THEN** it is reported as not found

### Requirement: Phones and social links
The system SHALL store business phones as a list of E.164 numbers with an optional label, and social links as a map of known networks (`instagram`, `facebook`, `tiktok`, `website`) to absolute URLs.

#### Scenario: Bad URL
- **WHEN** a social link value is `instagram.com/anna` without scheme
- **THEN** validation fails

### Requirement: Booking settings
The system SHALL hold per-business `booking_min_lead_minutes` (integer ≥ 0, default 60) and `booking_max_horizon_days` (integer between 1 and 365, default 60). Online booking MUST NOT accept a start time earlier than now plus the lead time or later than now plus the horizon.

#### Scenario: Too soon
- **WHEN** lead time is 60 minutes and a client books a slot starting in 30 minutes
- **THEN** the booking is rejected

#### Scenario: Too far ahead
- **WHEN** horizon is 60 days and a client books a slot 90 days away
- **THEN** the booking is rejected

### Requirement: Business currency
The system SHALL store a currency code (ISO 4217) on each business. Only currencies in the supported list are accepted, which currently contains `UAH` only, and the default is `UAH`.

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

### Requirement: Working hours
The system SHALL define business working hours as one entry per weekday (1–7, Monday = 1) with `opens_at`, `closes_at` and `is_closed`. A weekday MUST NOT have more than one entry, `opens_at` MUST be earlier than `closes_at` unless closed, and times are local to the business location.

#### Scenario: Closed day
- **WHEN** Sunday has `is_closed = true`
- **THEN** no opening or closing time is required for it

#### Scenario: Inverted hours
- **WHEN** `opens_at` is 18:00 and `closes_at` is 09:00 on an open day
- **THEN** validation fails

### Requirement: Moderation audit trail
The system SHALL record a moderation event for every admin action on a business, with business, action (`APPROVE`, `REJECT`, `HIDE`, `UNHIDE`), admin user, reason and timestamp. A reason MUST be required for `REJECT` and `HIDE`, and events MUST NOT be editable or deletable.

#### Scenario: Reject without reason
- **WHEN** an admin rejects a business without a reason
- **THEN** validation fails

#### Scenario: Approval is logged
- **WHEN** an admin approves a `PENDING_REVIEW` business
- **THEN** status becomes `PUBLISHED` and an `APPROVE` event is stored

### Requirement: Rating aggregate
The system SHALL expose `rating_avg` (0–5, one decimal) and `reviews_count` on a business, derived from its published reviews only.

#### Scenario: No reviews
- **WHEN** a business has no published reviews
- **THEN** `rating_avg` is 0 and `reviews_count` is 0
