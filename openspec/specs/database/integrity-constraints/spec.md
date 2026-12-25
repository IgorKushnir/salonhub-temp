# integrity-constraints Specification

## Purpose

Defines the rules the database itself enforces, regardless of application code.

### Story

Some rules are too important to trust to application code alone: duplicates, double bookings and orphaned records. The database refuses them, and the API turns the refusal into a clear error.

Related parts:

- [Migrations and seed data](../migrations/spec.md)
- [No double booking](../../appointment/appointment-double-booking/spec.md)
- [Business location](../../location/locations/spec.md)
- [Business creation](../../business/businesses/spec.md)

### Technical details

- `Unique`: Business slug; (provider, provider subject); review per appointment; favorite per (user, business); location per business; one `OWNER` per business; client phone and email per business.
- `Exclusion`: Overlapping non-cancelled appointments of one employee.
- `Geography`: Business location point is a PostGIS `geography(Point, 4326)` with a spatial index.
- `Foreign keys`: Between related tables; appointments block deletion of what they reference.
- `Error mapping`: Unique, exclusion and foreign-key violations become HTTP 409.

## Requirements

### Requirement: Database-enforced uniqueness and ownership rules
The system SHALL enforce in the database: unique business slug, unique (provider, provider subject), unique review per appointment, unique favorite per user and business, unique location per business, and at most one `OWNER` employee per business. Client phone and email MUST be unique per business when present.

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
The system SHALL use foreign keys between related tables. Deleting anything referenced by an appointment MUST be refused, because appointments are kept for history.

#### Scenario: Delete employee with appointments
- **WHEN** an employee that has appointments is deleted
- **THEN** the delete is refused
