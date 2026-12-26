# category-listing Specification

## Purpose

Defines how clients and businesses read the catalog tree.

### Story

Pickers and category pages show the tree: categories, then their groups. Only active nodes are shown, ordered by `sort`, with names in the user's language.

Related parts:

- [Catalog categories](../categories/spec.md)
- [Procedure groups](../../procedure-group/procedure-groups/spec.md)
- [Procedure creation](../../procedure/procedures/spec.md)

### Technical details

- `depth`: Tree of categories → groups.
- `locale`: Names are returned for the requested locale, falling back to `en`.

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
