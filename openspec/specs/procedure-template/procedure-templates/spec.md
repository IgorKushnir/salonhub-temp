# procedure-templates Specification

## Purpose

Defines the standard procedures businesses choose from, with optional defaults.

### Story

A template is a standard procedure such as "Women's haircut". Businesses create their own procedure from a template so that names and SEO pages are consistent across the platform.

Related parts:

- [Procedure groups](../../procedure-group/procedure-groups/spec.md)
- [Procedure creation](../../procedure/procedures/spec.md)

### Technical details

- `group_id`: The group; exactly one. The category is resolved through the group.
- `slug, name, sort, is_active`: As for categories; slug unique within the group.
- `suggested_duration_min`: Optional positive integer used only to prefill a procedure.

## Requirements

### Requirement: Template in a group
The system SHALL require every procedure template to belong to exactly one group and resolve its category through that group.

#### Scenario: Orphan template
- **WHEN** a template has no group
- **THEN** validation fails

#### Scenario: Category resolved
- **WHEN** a template is created for group `manicure`
- **THEN** its category is resolved through that group

### Requirement: Default values on templates
The system SHALL allow a template to carry an optional suggested duration in minutes, used only to prefill a business procedure.

#### Scenario: Prefill
- **WHEN** a business creates a procedure from a template with suggested duration 60
- **THEN** the form value defaults to 60 and can be changed
