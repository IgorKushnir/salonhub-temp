# procedure-groups Specification

## Purpose

Defines the middle level of the catalog, grouping related procedure templates.

### Story

A procedure group sits inside one category and holds templates, for example "Haircuts" in "Hair". Naming, slugs and permissions follow the category rules.

Related parts:

- [Catalog categories](../../category/categories/spec.md)
- [Procedure templates](../../procedure-template/procedure-templates/spec.md)

### Technical details

- `category_id`: The category; exactly one.
- `slug, name, sort, is_active`: As for categories; slug unique within the category.

## Requirements

### Requirement: Group in a category
The system SHALL require every procedure group to belong to exactly one category, with a slug unique among that category's groups.

#### Scenario: Group without category
- **WHEN** a group has no category
- **THEN** validation fails

#### Scenario: Same slug in two categories
- **WHEN** two categories each have a group `basic`
- **THEN** both are valid
