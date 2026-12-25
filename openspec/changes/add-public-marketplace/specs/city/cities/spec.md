# Spec Delta

## ADDED Requirements

### Requirement: Read a city by slug
The system SHALL let anyone read an active city by its slug, with its names, region and districts.

#### Scenario: Known city
- **WHEN** the city `kyiv` is requested
- **THEN** it is returned with its districts

#### Scenario: Unknown or inactive city
- **WHEN** the slug does not exist or the city is inactive
- **THEN** the response is 404

### Requirement: Cities with businesses
The system SHALL list the active cities that have at least one published business, with their number, the largest number first and then by name. At most 60 are returned.

#### Scenario: Only published businesses count
- **WHEN** a city has two published businesses and one draft
- **THEN** it is listed with the number 2

#### Scenario: Last business hidden
- **WHEN** the only published business of a city is hidden
- **THEN** the city is no longer listed
