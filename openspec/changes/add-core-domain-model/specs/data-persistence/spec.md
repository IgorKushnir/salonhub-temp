# Spec Delta

## Purpose

Defines how the domain model is stored in PostgreSQL: versioned migrations, database-enforced integrity rules, and a repeatable way to create the schema from scratch.

## ADDED Requirements

### Requirement: Versioned migrations
The system SHALL create and change the database schema only through ordered, committed migrations, and MUST NOT rely on automatic schema synchronization in any environment. Running all migrations on an empty database MUST produce the full schema, and each migration MUST be reversible.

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
The system SHALL name tables and columns after the entities and fields in the specs (`snake_case`), and every field a contract marks required MUST be `NOT NULL` in the database.

#### Scenario: Required field
- **WHEN** an insert omits `businesses.name`
- **THEN** the database rejects it

### Requirement: Database-enforced uniqueness and ownership rules
The system SHALL enforce in the database: unique business slug, unique (provider, provider subject), unique review per appointment, unique favorite per (user, business), unique location per business, and at most one `OWNER` employee per business. Client phone and email MUST be unique per business when present.

#### Scenario: Duplicate slug
- **WHEN** two businesses are inserted with the same slug
- **THEN** the second insert fails with a unique violation

#### Scenario: Second location
- **WHEN** a second location is inserted for the same business
- **THEN** it fails with a unique violation

#### Scenario: Second owner
- **WHEN** a second `OWNER` employee is inserted for a business
- **THEN** it fails with a unique violation

### Requirement: Database-enforced no double booking
The system SHALL reject overlapping non-cancelled appointments of one employee with an exclusion constraint over the employee and the half-open range from `starts_at` to `buffer_end_at`, and the API MUST translate the violation into a conflict response.

#### Scenario: Overlap at the database
- **WHEN** two overlapping appointments for one employee are inserted directly in SQL
- **THEN** the second fails with an exclusion violation

#### Scenario: Cancelled does not block
- **WHEN** the earlier overlapping appointment is `CANCELLED`
- **THEN** the insert succeeds

### Requirement: Geographic data
The system SHALL store a business location's point as a PostGIS `geography(Point, 4326)` with a spatial index, and distance queries MUST use it.

#### Scenario: Nearby search
- **WHEN** businesses are queried within 3 km of a point
- **THEN** only locations within that distance are returned, nearest first

### Requirement: Referential integrity
The system SHALL use foreign keys between related tables. Deleting a user, business or employee MUST NOT leave orphan rows, and deleting anything referenced by an appointment MUST be refused (appointments are kept for history).

#### Scenario: Delete employee with appointments
- **WHEN** an employee that has appointments is deleted
- **THEN** the delete is refused

### Requirement: Seed data
The system SHALL provide an idempotent seed for supported cities and a minimal catalog (categories, groups, templates) so a new environment is usable.

#### Scenario: Seed twice
- **WHEN** the seed runs twice
- **THEN** no duplicate rows exist
