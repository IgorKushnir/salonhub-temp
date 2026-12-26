# categories Specification

## Purpose

Defines the top level of the procedure catalog, with translated names and SEO slugs.

### Story

The catalog organizes procedures as categories (for example "Hair"), which contain procedure groups ("Haircuts"). Admins maintain it; businesses pick from it, name their own procedures, and can suggest what is missing.

A new environment starts with 11 main categories. A business chooses one of them as its main category.

Every level has a name in each language and a slug. The slug is the same in all languages, so URLs differ only by the language prefix and localized path words.

Related parts:

- [Catalog browsing](../category-listing/spec.md)
- [Business creation](../../business/businesses/spec.md)
- [Migrations and seed data](../../database/migrations/spec.md)
- [Procedure groups](../../procedure-group/procedure-groups/spec.md)
- [Catalog suggestions](../../catalog-suggestion/catalog-suggestions/spec.md)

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

### Requirement: Starter categories
The system SHALL provide a starter list of 11 main categories with names in both languages and a fixed order. An update of the list MUST keep existing categories, what refers to them, and names that admins have changed.

#### Scenario: New environment
- **WHEN** an empty database is migrated and seeded
- **THEN** the catalog lists these categories in this order:
  - `nails`: Nail services / Нігтьовий сервіс
  - `makeup`: Makeup / Макіяж
  - `cosmetology`: Cosmetology / Косметологія
  - `brows-and-lashes`: Brows and lashes / Брови та вії
  - `barbering`: Barbering / Барберінг
  - `hair-removal`: Hair removal / Видалення волосся
  - `tattoo-and-piercing`: Tattoo and piercing / Тату та пірсинг
  - `massage`: Massage / Масаж
  - `hair`: Hairdressing / Перукарські послуги
  - `body-care`: Body care / Догляд за тілом
  - `permanent-makeup`: Permanent makeup / Перманентний макіяж (татуаж)

#### Scenario: Existing environment
- **WHEN** a database that already has `hair`, `nails` and `brows-and-lashes` is migrated and seeded
- **THEN** these three keep their ids and everything that refers to them, and the list has the names and order above

#### Scenario: Category renamed by an admin
- **WHEN** an admin has given `hair` a name of their own before the update
- **THEN** that name is kept
