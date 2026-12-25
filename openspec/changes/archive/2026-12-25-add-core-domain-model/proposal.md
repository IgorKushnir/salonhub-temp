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

Specs are nested as `<entity>/<capability>`, one capability per part of the entity's story (creation, editing, deletion, listing, preview, extra actions). Parts are linked to each other. Only the parts the product actually needs are created.

### New Capabilities
- `user/`: `users` (registration), `user-editing`, `user-preview`.
- `auth-identity/`: `auth-identities` (Google/Apple sign-in links).
- `otp-code/`: `otp-codes` (issue and verify one-time codes).
- `session/`: `sessions` (login sessions and refresh-token rotation).
- `business/`: `businesses` (creation), `business-editing`, `business-status` (draft → published lifecycle), `business-listing`, `business-preview`.
- `moderation-event/`: `moderation-events` (admin decision log).
- `working-hour/`: `working-hours`.
- `city/`: `cities`; `district/`: `districts`.
- `location/`: `locations` (one address per business), `location-editing`, `location-search`.
- `media/`: `media-uploads`, `media-editing`, `media-previews`.
- `category/`: `categories`, `category-listing`; `procedure-group/`: `procedure-groups`; `procedure-template/`: `procedure-templates`.
- `procedure/`: `procedures` (creation), `procedure-editing`, `procedure-deletion`, `procedure-listing`.
- `employee/`: `employees`, `employee-editing`, `employee-listing`; `employee-invite/`: `employee-invites`; `employee-procedure/`: `employee-procedures`.
- `shift/`: `shifts`, `shift-availability`; `shift-template/`: `shift-templates`; `time-off/`: `time-off-entries`.
- `client/`: `clients`, `client-preview`, `client-deletion`.
- `appointment/`: `appointments` (creation), `appointment-double-booking`, `appointment-status-changes`.
- `reminder-setting/`: `reminder-settings`; `notification/`: `notification-scheduling`, `notifications`.
- `review/`: `reviews`, `review-replies`, `review-moderation`, `review-ratings`.
- `favorite/`: `favorites`, `favorite-listing`, `favorite-deletion`.
- `database/`: `migrations` (migrations and seed data), `integrity-constraints`. The database is not a business entity, so it gets its own folder for the cross-cutting rules.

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
