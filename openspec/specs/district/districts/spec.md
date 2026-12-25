# districts Specification

## Purpose

Defines districts inside a city, so businesses can be narrowed down by area.

### Story

Large cities are split into districts. A business location can name its district, and clients can filter by it.

Related parts:

- [Cities](../../city/cities/spec.md)
- [Business location](../../location/locations/spec.md)

### Technical details

- `id`: UUID.
- `city_id`: The city it belongs to; exactly one.
- `slug`: Unique within the city.
- `name`: Translated name for each locale.

## Requirements

### Requirement: Districts belong to one city
The system SHALL define districts that belong to exactly one city, with translated names and a slug unique within that city.

#### Scenario: Same slug in two cities
- **WHEN** two different cities each have a district `center`
- **THEN** both are valid

#### Scenario: Duplicate in one city
- **WHEN** a city gets two districts with slug `center`
- **THEN** the second is rejected
