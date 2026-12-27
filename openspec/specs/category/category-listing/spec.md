# category-listing Specification

## Purpose

Defines how clients and businesses read the catalog tree.

### Story

Pickers and category pages show the tree: categories, then their groups. Only active nodes are shown, ordered by `sort`, with names in the user's language.

The pages of a city offer only the categories in which the city has published businesses, so no link leads to an empty page.

Related parts:

- [Catalog categories](../categories/spec.md)
- [Procedure groups](../../procedure-group/procedure-groups/spec.md)
- [Procedure creation](../../procedure/procedures/spec.md)
- [Search results](../../marketplace/search-results/spec.md)

### Technical details

- `depth`: Tree of categories → groups.
- `locale`: Names are returned for the requested locale, falling back to `en`.
- `categories of a city`: Slugs of the active categories in which the public search finds a business of that city.

## Requirements

### Requirement: Browse the tree
The system SHALL return the catalog as a tree of active categories with their active groups, both ordered by `sort`, with names in the requested locale and falling back to `en`.

#### Scenario: Inactive node
- **WHEN** a category is inactive
- **THEN** it and its groups are absent from the tree

#### Scenario: Inactive group
- **WHEN** a group is inactive
- **THEN** it is absent from the tree and its category stays

#### Scenario: Locale
- **WHEN** the locale is `ua`
- **THEN** names are returned in Ukrainian

### Requirement: Categories with businesses in a city
The system SHALL let anyone read which active categories have at least one published business in a city, in the order of the catalog. A business belongs to a category by the same rule as in the public search.

#### Scenario: Main category and procedures
- **WHEN** the only published business of a city has the main category `hair` and an active procedure in `nails`
- **THEN** exactly `hair` and `nails` are returned

#### Scenario: Only a draft
- **WHEN** the only business with massage in the city is a draft
- **THEN** `massage` is not returned

#### Scenario: City without businesses
- **WHEN** the city has no published business or does not exist
- **THEN** the list is empty
