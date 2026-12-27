# cities Specification

## Purpose

Defines the cities where businesses can be located, with translated names and SEO slugs.

### Story

SalonHub shows businesses per city, and each city with published businesses has its own page, such as `/en/kyiv/salons`. The list has every city and settlement of Ukraine from the state register, without villages. Admins can rename or hide them. Each city has a name in every supported language.

People find a city by typing the beginning of its name in either language. Places with the same name are told apart by their region. Clients who look for a salon are offered only cities with published businesses; owners who enter an address can choose any.

Related parts:

- [Districts](../../district/districts/spec.md)
- [Location editing](../../location/location-editing/spec.md)
- [Address suggestions](../../location/address-suggestions/spec.md)
- [Business location](../../location/locations/spec.md)
- [Home page](../../marketplace/home-page/spec.md)
- [Search results](../../marketplace/search-results/spec.md)
- [Migrations and seed data](../../database/migrations/spec.md)

### Technical details

- `id`: UUID.
- `slug`: Unique lowercase ASCII with hyphens; same in all languages.
- `name`: Object with a required value for each locale: `{ "en": "Kyiv", "ua": "Київ" }`.
- `katottg_code`: Code in the state register KATOTTG.
- `region`: Region in each language; also names the district or community when needed to tell places apart.
- `center`: Center point; empty when it is not known.
- `population`: Orders the search results; empty when it is not known.
- `is_active`: Inactive cities are hidden from pickers.

## Requirements

### Requirement: Cities with translated names
The system SHALL define cities with a name in each supported locale and a unique slug. Only admins MAY create or change cities.

#### Scenario: City with both names
- **WHEN** a city has `en: "Kyiv"`, `ua: "Київ"` and slug `kyiv`
- **THEN** it passes validation

#### Scenario: Missing translation
- **WHEN** a city has no `ua` name
- **THEN** validation fails

#### Scenario: Duplicate slug
- **WHEN** a second city uses slug `kyiv`
- **THEN** the operation is rejected as a conflict

### Requirement: Cities and settlements of Ukraine

The system SHALL provide every city and settlement (селище) of the state register KATOTTG with its register code, names in both languages and region. Villages are not included. An update of the list MUST keep existing cities, their web addresses, and names or visibility that admins have changed.

#### Scenario: Small town

- **WHEN** a new environment is migrated and seeded
- **THEN** Brovary is in the list with the names `Brovary` / `Бровари` and the region `Kyiv region` / `Київська область`

#### Scenario: Existing environment

- **WHEN** a database with the first five cities is migrated and seeded
- **THEN** these cities keep their ids, slugs, districts and names, and get a register code, region and center

#### Scenario: Seed twice

- **WHEN** the seed runs again
- **THEN** no city is added or changed

### Requirement: Places with the same name

The system SHALL let people tell places with the same name apart by their region, which MUST also name the district or community when the region alone is not enough. When even the community is the same, the text of a settlement MUST also have its number from the register code. Every place MUST have its own slug, and a slug MUST NOT change when the list is updated.

#### Scenario: Different regions

- **WHEN** two settlements with one name are in different regions
- **THEN** each has its own slug, and their regions differ

#### Scenario: One region

- **WHEN** two settlements with one name are in the same region
- **THEN** the region text of each also names its district, or its community when the district is the same too

#### Scenario: One community

- **WHEN** two settlements with one name are in the same community
- **THEN** the region text of each also has its number from the register code, for example `settlement 065` / `селище 065`

### Requirement: City center

The system SHALL store the center point of a city when it is known. A city without a known center MUST still be usable for a location.

#### Scenario: Known center

- **WHEN** Brovary is read
- **THEN** its center is a point within 5 km of 50.511, 30.791

#### Scenario: Unknown center

- **WHEN** a settlement could not be matched with coordinates
- **THEN** it is in the list with an empty center

### Requirement: Find a city by name

The system SHALL let anyone search active cities by the beginning of any word of the name in either language, ignoring letter case and apostrophes. Names that begin with the text come first, then larger cities. At most 20 are returned.

#### Scenario: Ukrainian name

- **WHEN** the search text is `бров`
- **THEN** Brovary is returned

#### Scenario: Latin name

- **WHEN** the search text is `Brov`
- **THEN** Brovary is returned

#### Scenario: Second word

- **WHEN** the search text is `ріг`
- **THEN** Kryvyi Rih is returned

#### Scenario: Apostrophe

- **WHEN** the search text is `камянець`
- **THEN** Кам'янець-Подільський is returned

#### Scenario: Empty search

- **WHEN** no search text is given
- **THEN** the 20 largest cities are returned

#### Scenario: Inactive city

- **WHEN** a city is inactive
- **THEN** the search does not return it

### Requirement: Read one city

The system SHALL let anyone read a city by id with its names, region, center and districts.

#### Scenario: Districts included

- **WHEN** Kyiv is read
- **THEN** it is returned with its districts

#### Scenario: City without districts

- **WHEN** a city without districts is read
- **THEN** its list of districts is empty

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
