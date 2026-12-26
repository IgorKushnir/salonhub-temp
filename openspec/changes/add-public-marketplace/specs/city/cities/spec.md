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

### Requirement: Search among cities with businesses
The system SHALL let anyone limit the search for a city by name to active cities that have at least one published business. Without this limit the search MUST return all matching active cities as before.

#### Scenario: City without businesses
- **WHEN** Brovary has no published business and `бров` is searched with the limit
- **THEN** Brovary is not returned

#### Scenario: Owner chooses a location
- **WHEN** the same text is searched without the limit
- **THEN** Brovary is returned
