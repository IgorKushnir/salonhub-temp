# business-listing Specification

## Purpose

Defines how clients find businesses and which businesses they are allowed to see.

### Story

Clients browse businesses by city, optionally by district, category or distance. They only ever see published businesses. Owners and staff see their own businesses in any status.

Related parts:

- [Business publication status](../business-status/spec.md)
- [Search by place](../../location/location-search/spec.md)
- [Business details](../business-preview/spec.md)

### Technical details

- `city`: City slug filter.
- `district`: District slug filter, only together with a city.
- `category`: Category slug filter.
- `near`: Point and radius in metres; results ordered by distance.
- `page, page_size`: Pagination, page size capped at 50.
- `owner view`: A separate list of the signed-in user's businesses in all statuses.

## Requirements

### Requirement: Public visibility
The system SHALL expose a business to anonymous clients (search, profile, booking) only while its status is `PUBLISHED`. Owners and staff MUST still see it in any status.

#### Scenario: Unpublished business
- **WHEN** an anonymous client requests a `HIDDEN` business by slug
- **THEN** it is reported as not found

#### Scenario: Owner sees draft
- **WHEN** the owner requests their `DRAFT` business
- **THEN** it is returned

### Requirement: Listing filters
The system SHALL list published businesses filtered by city, district, category and distance, with pagination.

#### Scenario: Filter by city
- **WHEN** businesses are queried with city `kyiv`
- **THEN** only published businesses located in Kyiv are returned

#### Scenario: Page size
- **WHEN** page_size is 500
- **THEN** validation fails
