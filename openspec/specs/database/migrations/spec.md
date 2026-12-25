# migrations Specification

## Purpose

Defines how the database schema is created, changed and seeded.

### Story

The database is created and changed only through ordered, committed migrations, so every environment ends up identical and any change can be undone. A seed fills in cities and the starter catalog so a new environment is usable.

Related parts:

- [Database integrity rules](../integrity-constraints/spec.md)

### Technical details

- `Tool`: TypeORM migrations; automatic schema synchronization is never used.
- `Naming`: Tables and columns use `snake_case` names from the specs.
- `Revert`: Every migration has a working `down`.
- `Seed`: Idempotent; safe to run repeatedly.

## Requirements

### Requirement: Versioned migrations
The system SHALL create and change the database schema only through ordered, committed migrations, and MUST NOT rely on automatic schema synchronization in any environment. Each migration MUST be reversible.

#### Scenario: Fresh database
- **WHEN** all migrations run on an empty PostgreSQL database
- **THEN** every table, index and constraint of the domain model exists

#### Scenario: Revert
- **WHEN** the latest migration is reverted
- **THEN** the schema returns to the state before it

#### Scenario: Re-run
- **WHEN** migrations run on an already migrated database
- **THEN** nothing changes and the command succeeds

### Requirement: Schema matches the contracts
The system SHALL name tables and columns after the entities and fields in the specs, and every field a contract marks required MUST be `NOT NULL` in the database.

#### Scenario: Required field
- **WHEN** an insert omits `businesses.name`
- **THEN** the database rejects it

### Requirement: Seed data
The system SHALL provide an idempotent seed for supported cities and a minimal catalog so a new environment is usable.

#### Scenario: Seed twice
- **WHEN** the seed runs twice
- **THEN** no duplicate rows exist
