# Proposal

## Why

SalonHub has a working monorepo but no business domain yet. Web, mobile and the API each need the same definition of users, businesses, procedures, staff, schedules and appointments. If each side defines its own shapes they will drift, and the double-booking guarantee (the core promise of a booking product) has no written contract. We need one source of truth now, before any feature code is written.

## What Changes

- Add Zod schemas and inferred TypeScript types for every core entity, in `packages/shared` (`schemas/`, `types/`). They are framework-free so web, mobile and the API all consume the same package.
- Add create/update/read/query variants per entity (the contract surface), plus shared enums (`BusinessType`, `BusinessStatus`, `PriceType`, `AppointmentStatus`, ...).
- Add NestJS request/response DTOs in `apps/api`, derived from the shared Zod schemas rather than hand-written, plus a global Zod validation pipe.
- Specify domain invariants that the contracts and the future persistence layer must honour, notably:
  - business slugs are unique;
  - an employee can never have two overlapping appointments, enforced by a Postgres exclusion constraint on `(employee_id, tstzrange(starts_at, buffer_end_at))`;
  - one review per appointment;
  - business status lifecycle `DRAFT → PENDING_REVIEW → PUBLISHED | REJECTED`, plus `HIDDEN`.
- Catalog and city names are i18n (`en`, `ua`) with an SEO slug, matching the existing `packages/internationalization` locales.
- Add persistence with TypeORM on PostgreSQL (with PostGIS): entities for every table, versioned migrations (no schema synchronization), the double-booking exclusion constraint, other database-level uniqueness rules, and idempotent seeds for cities and the catalog.
- A user can own several businesses; each business is one salon with exactly one address.
- Money is stored in integer minor units with a currency code. `UAH` is the only supported currency for now, but the currency is a field, not a hard-coded assumption.
- Not in scope: endpoints/controllers, UI, payment, and the notification delivery providers.

## Capabilities

### New Capabilities
- `identity-sessions`: users, Google/Apple auth identities, OTP codes, sessions and refresh tokens.
- `business-profile`: business (salon or solo master) profile, status lifecycle, booking settings, working hours, and moderation audit events.
- `business-locations`: cities, districts and a business's physical location with geo point.
- `data-persistence`: migrations, database-enforced integrity rules, PostGIS geography, and seed data.
- `media-assets`: polymorphic images (logo, cover, gallery, avatar) with storage key and variants.
- `service-catalog`: categories → procedure groups → procedure templates, with i18n names and SEO slugs.
- `business-procedures`: procedures a business offers (duration, buffer, price, price type, online booking, status).
- `staff-management`: employees, roles, invites, and which procedures each employee performs (with overrides).
- `staff-scheduling`: employee shifts, weekly shift templates and time off.
- `client-records`: per-business CRM client records.
- `appointment-booking`: appointments, statuses, source, and the no-double-booking guarantee.
- `appointment-reminders`: per-business reminder settings and the notification outbox/log.
- `business-reviews`: ratings, text, business replies and aggregate rating on the business.
- `business-favorites`: users saving businesses.

### Modified Capabilities
<!-- None: openspec/specs is empty. -->

## Impact

- `packages/shared`: new `src/schemas/*`, `src/types/*` (root entry stays React-free so mobile and the API can import it). `zod` is already a dependency of `shared`.
- `apps/api`: new DTO classes and a validation pipe; adds a small in-repo `createZodDto` helper and `ZodValidationPipe` (no new runtime dependency; see design.md).
- `packages/internationalization`: the `en`/`ua` locale tuple moves to `shared` (framework-free) and is re-exported here; no message changes expected.
- `apps/api`: adds `typeorm`, `@nestjs/typeorm`, `pg`; entities, migrations, data source and seed under `src/database/`; migration scripts in `package.json`.
- `docker/compose.yml`: Postgres image changes to one that includes PostGIS.
- `.env.example`: `DATABASE_URL` is now used (already present).
- Follow-up changes depend on this one: auth endpoints, booking engine (slot search), business and catalog endpoints.
