# Spec Delta

## Purpose

Defines cities, districts and a business's physical location so businesses can be found by place and shown on a map, with SEO-friendly city slugs.

## ADDED Requirements

### Requirement: Cities and districts
The system SHALL define cities with i18n names (`en`, `ua`) and a unique URL slug, and districts that belong to exactly one city, also with i18n names and a slug unique within the city.

#### Scenario: City with both names
- **WHEN** a city has `en: "Kyiv"`, `ua: "Київ"` and slug `kyiv`
- **THEN** it passes validation

#### Scenario: Missing translation
- **WHEN** a city has no `ua` name
- **THEN** validation fails

### Requirement: Business location
The system SHALL store a business location with address text, optional `place_id`, city, optional district, geo point (longitude, latitude) and an optional directions note. A business is one salon and MUST have exactly one location once it leaves `DRAFT` (a draft may have none yet), and never more than one. The district, when present, MUST belong to the chosen city.

#### Scenario: District of another city
- **WHEN** a location's district belongs to Lviv but its city is Kyiv
- **THEN** validation fails

#### Scenario: Invalid coordinates
- **WHEN** latitude is 120
- **THEN** validation fails

#### Scenario: Second location
- **WHEN** a business that already has a location gets another
- **THEN** the operation is rejected as a conflict

### Requirement: Publishing requires a location
The system SHALL refuse to submit a business for review while it has no location.

#### Scenario: Submit without location
- **WHEN** an owner submits a `DRAFT` business that has no location
- **THEN** the submission is rejected and names the missing location

### Requirement: Search by place
The system SHALL allow listing published businesses by city slug, optionally narrowed by district, and by distance from a point.

#### Scenario: Filter by city
- **WHEN** businesses are queried with city `kyiv`
- **THEN** only published businesses located in Kyiv are returned
