# locations Specification

## Purpose

Defines the single address and map point of a business.

### Story

A business is one salon with one address. The owner enters the address, picks the city (and district), and places a point on the map. Clients use this to find the salon and get directions.

Related parts:

- [Location editing](../location-editing/spec.md)
- [Search by place](../location-search/spec.md)
- [Cities](../../city/cities/spec.md)
- [Districts](../../district/districts/spec.md)
- [Business publication status](../../business/business-status/spec.md)

### Technical details

- `business_id`: The business; at most one location per business.
- `address`: Address text shown to clients.
- `place_id`: Optional id from the map provider.
- `city_id`: Required city.
- `district_id`: Optional; must belong to the chosen city.
- `geo`: Point `{ lng, lat }` with longitude −180..180 and latitude −90..90.
- `directions_note`: Optional hint such as "second floor, yellow door".

## Requirements

### Requirement: Business location
The system SHALL store a business location with address, optional place id, city, optional district, geo point and an optional directions note. A business MUST have exactly one location once it leaves `DRAFT` and never more than one. The district MUST belong to the chosen city.

#### Scenario: District of another city
- **WHEN** a location's district belongs to Lviv but its city is Kyiv
- **THEN** validation fails

#### Scenario: Invalid coordinates
- **WHEN** latitude is 120
- **THEN** validation fails

#### Scenario: Second location
- **WHEN** a business that already has a location gets another
- **THEN** the operation is rejected as a conflict
