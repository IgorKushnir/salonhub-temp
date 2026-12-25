# categories Specification

## Purpose

Defines the top level of the procedure catalog, with translated names and SEO slugs.

### Story

The catalog organizes procedures as categories (for example "Hair"), which contain procedure groups ("Haircuts"), which contain procedure templates ("Women's haircut"). Admins maintain it; businesses pick from it.

Every level has a name in each language and a slug. The slug is the same in all languages, so URLs differ only by the language prefix and localized path words.

Related parts:

- [Catalog browsing](../category-listing/spec.md)
- [Procedure groups](../../procedure-group/procedure-groups/spec.md)
- [Procedure templates](../../procedure-template/procedure-templates/spec.md)

### Technical details

- `id`: UUID.
- `slug`: Lowercase ASCII with hyphens; unique among siblings (categories are top level, so globally unique).
- `name`: Object with a required value for each locale.
- `sort`: Display order.
- `is_active`: Inactive nodes are hidden from pickers.

## Requirements

### Requirement: Translated names and SEO slug
The system SHALL give every catalog node a name in each supported locale and a slug unique among its siblings. Slugs MUST be lowercase ASCII with hyphens and the same across locales.

#### Scenario: Complete names
- **WHEN** a category has `en: "Hair"`, `ua: "Волосся"`, slug `hair`
- **THEN** it passes validation

#### Scenario: Non-ASCII slug
- **WHEN** the slug is `волосся`
- **THEN** validation fails

#### Scenario: Duplicate slug
- **WHEN** two categories share a slug
- **THEN** the second is rejected

### Requirement: Catalog is read-only for businesses
The system SHALL let only platform admins create, change or deactivate catalog nodes. Business users MUST only read the catalog.

#### Scenario: Business edits a category
- **WHEN** a business owner tries to change a category name
- **THEN** the request is forbidden
