# cities Specification

## Purpose

Defines the cities where businesses can be located, with translated names and SEO slugs.

### Story

SalonHub shows businesses per city, and each city has its own web address such as `/en/kyiv/salons`. Admins maintain the list of supported cities. Each city has a name in every supported language.

Related parts:

- [Districts](../../district/districts/spec.md)
- [Business location](../../location/locations/spec.md)
- [Migrations and seed data](../../database/migrations/spec.md)

### Technical details

- `id`: UUID.
- `slug`: Unique lowercase ASCII with hyphens; same in all languages.
- `name`: Object with a required value for each locale: `{ "en": "Kyiv", "ua": "Київ" }`.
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
