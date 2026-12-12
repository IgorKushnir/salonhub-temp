# Spec Delta

## Purpose

Defines the platform-wide catalog of categories, procedure groups and procedure templates with translated names and SEO slugs, so businesses pick standard procedures and clients browse consistently.

## ADDED Requirements

### Requirement: Catalog hierarchy
The system SHALL organize the catalog as categories containing procedure groups, which contain procedure templates. Each group MUST belong to exactly one category and each template to exactly one group.

#### Scenario: Template in a group
- **WHEN** a template is created for group `manicure`
- **THEN** its category is resolved through that group

#### Scenario: Orphan template
- **WHEN** a template has no group
- **THEN** validation fails

### Requirement: Translated names and SEO slug
The system SHALL give every catalog node a name in each supported locale (`en`, `ua`) and a slug unique among its siblings. Slugs MUST be lowercase ASCII with hyphens and MUST be the same across locales, so URLs differ only by the locale prefix and localized path words.

#### Scenario: Complete names
- **WHEN** a group has `en: "Manicure"`, `ua: "Манікюр"`, slug `manicure`
- **THEN** it passes validation

#### Scenario: Non-ASCII slug
- **WHEN** the slug is `манікюр`
- **THEN** validation fails

#### Scenario: Duplicate sibling slug
- **WHEN** two groups of one category share a slug
- **THEN** the second is rejected

### Requirement: Catalog is read-only for businesses
The system SHALL let only platform admins create, change or deactivate catalog nodes. Business users MUST only read the catalog.

#### Scenario: Business edits a template
- **WHEN** a business owner tries to change a template name
- **THEN** the request is forbidden

### Requirement: Default values on templates
The system SHALL allow a template to carry an optional suggested duration in minutes, used only to prefill a business procedure.

#### Scenario: Prefill
- **WHEN** a business creates a procedure from a template with suggested duration 60
- **THEN** the form value defaults to 60 and can be changed
