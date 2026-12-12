# Design

## Context

- `packages/shared` already exposes a framework-free root entry (`src/index.ts` → `types`, `schemas`) built with tsup to CJS and ESM, and React-only subpaths (`./components`, `./queries`) consumed as source. Today it holds only a sample `loginSchema` and `HealthResponse`.
- `apps/api` is NestJS 12 (CommonJS, `moduleResolution: Node`) and imports types from `@salonhub/shared` through the built `dist`. It has no DTOs, validation pipe, ORM or database yet.
- Web (Next.js) and a future mobile app must consume the same contracts. The repo rule is: validation schemas are Zod, in `packages/shared/schemas`; types are inferred from them; non-schema types live in `packages/shared/types`.
- Supported locales are `en` and `ua`, defined in `packages/internationalization`. See `proposal.md` for motivation and `specs/` for requirements.

## Goals / Non-Goals

**Goals:**
- One Zod schema per entity and per operation shape, with every TypeScript type inferred from it.
- Backend DTOs that cannot drift from the schemas.
- Contracts usable from React Native/mobile: no Node, DOM, React or Nest imports in the root entry.
- Write down cross-field and cross-entity rules in a form the persistence layer can implement (notably the exclusion constraint).

**Non-Goals:**
- Choosing an ORM, writing migrations or running a database. Those are the next change.
- HTTP endpoints, controllers, auth guards, UI.
- Enforcing rules that need data access (slug uniqueness, status transitions needing current state, performer-of-procedure checks). Schemas validate shape and local invariants; services enforce the rest.

## Decisions

### 1. Schemas live in `packages/shared/src/schemas`, one file per domain area
Files: `identity`, `business`, `location`, `media`, `catalog`, `procedure`, `employee`, `schedule`, `client`, `appointment`, `reminder`, `review`, `favorite`, plus `common` (ids, E.164 phone, slug, locale map, money, time-of-day, enums). Each exports the enum values as `as const` arrays and the schemas; `z.enum(values)` is used so enums are reusable on mobile.
- *Alternative:* one big file per entity with its types. Rejected: it hides shared primitives and encourages duplicated regexes.

### 2. Four schema shapes per entity
`XSchema` (read model as returned to clients), `CreateXSchema`, `UpdateXSchema` (`partial()` of create minus immutable fields), and where needed `XQuerySchema` (list filters). Types are `z.infer`/`z.input` of these. Server-only shapes (e.g. `password_hash`, stored OTP hash, refresh-token hash) are defined as a separate `XRecordSchema` that is never exported from the client-facing entry. 
- *Alternative:* a single schema plus `omit` in callers. Rejected: it makes it easy to leak `password_hash`.

### 3. Naming and wire format
Property names are `snake_case` on the wire to match the requested column names and keep DB, API and clients aligned without a mapper. Ids are UUID strings, timestamps are ISO 8601 UTC strings (`z.iso.datetime()`), dates are `YYYY-MM-DD`, times of day are `HH:mm`, money is an integer in minor units plus an ISO 4217 currency code, durations are integer minutes. Dates and times that are "local to the business" are intentionally not instants.
- *Alternative:* camelCase on the wire. Rejected for now: a rename layer adds failure points; revisit if mobile prefers it.

### 4. i18n fields are `Record<Locale, string>`
Catalog and city names use an object keyed by the shared locale tuple (`en`, `ua`), all required. Stored as `jsonb` in the persistence layer. Slugs are locale-independent.
- *Alternative:* a translations table. Rejected: more joins for read-heavy catalog pages, and the locale list is small and fixed.
- The locale tuple (`en`, `ua`) is defined once in `packages/shared` (framework-free) and re-exported by `packages/internationalization`. `shared` must not depend on `internationalization`, which pulls in `next-intl` and would reach mobile bundles.

### 5. DTOs derive from schemas with a small in-repo helper
Add `apps/api/src/common/zod/createZodDto.ts` (a class factory exposing `schema`) and a global `ZodValidationPipe` that parses with `dto.schema` and returns a 400 with `issues`. DTO classes (`CreateBusinessDto extends createZodDto(CreateBusinessSchema)`) are the Nest-facing names. 
- *Alternative:* `nestjs-zod`. It is the obvious fit, but its peer range stops at `@nestjs/common` 11 while this repo is on 12, so it would start with a peer warning. The helper is ~40 lines and easily swapped later.
- *Alternative:* class-validator DTOs written by hand. Rejected: duplicates every rule and drifts.

### 6. The root entry stays React- and Nest-free
Everything above is exported from `@salonhub/shared` (the tsup-built root). Zod is already a dependency of `shared`. No `reflect-metadata`, no decorators in `shared`.

### 7. Cross-field rules use `superRefine`; cross-entity rules are documented
Local invariants (end after start, price vs. price type, contact required, district belongs to city when both ids are given with their parent) are in schemas with `superRefine`, producing issues with a path to the offending field. Status transitions are exported as a pure `canTransition(from, to)` plus a transition map, shared by clients and the API.

### 8. Double-booking guarantee is a database constraint, specified here
The persistence layer MUST create, on `appointments`:
```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE appointments ADD CONSTRAINT appointments_no_overlap
  EXCLUDE USING gist (employee_id WITH =, tstzrange(starts_at, buffer_end_at, '[)') WITH &&)
  WHERE (status <> 'CANCELLED');
```
Half-open ranges let a booking start exactly when the previous buffer ends. Cancelled rows are excluded so slots are reusable. The API maps the resulting `exclusion_violation` (SQLSTATE `23P01`) to HTTP 409. The Zod schema enforces only `starts_at < ends_at <= buffer_end_at`.
- *Alternative:* app-level locking or a serializable check-then-insert. Rejected: still racy across instances.
- Consider whether `NO_SHOW` and `COMPLETED` should keep blocking their range; yes, they stay in the constraint (they occurred in that time).

### 9. Other data-layer hints recorded for the persistence change
- `businesses.slug` unique; `employees` partial unique index so a business has one `OWNER`; `reviews.appointment_id` unique; `favorites (user_id, business_id)` unique; `auth_identities (provider, provider_subject)` unique; `clients (business_id, phone)` and `(business_id, email)` partial unique indexes.
- `business_locations.geo` is PostGIS `geography(Point, 4326)`; the contract uses `{ lng, lat }`.
- Tokens and OTPs are stored as hashes only; `password_hash` uses a memory-hard hash (argon2id).
- `rating_avg` and `reviews_count` are denormalized on `businesses`, updated in the same transaction as the review write.

### 10. Polymorphic media is validated, not foreign-keyed
`media (owner_type, owner_id)` cannot have a DB foreign key. The schema validates owner type against kind; the service verifies the owner exists. 

## Risks / Trade-offs

- [Scope: ~25 entities in one change] → Tasks are grouped by domain area so they can land as separate commits; each group ends green on typecheck and tests.
- [Contracts get ahead of the database and need rework] → Keep the persistence change next and treat any schema/column mismatch as a change to both; the specs are the shared source of truth.
- [`snake_case` on the wire is un-idiomatic in TypeScript] → Accepted for traceability; a mapper can be added at the client boundary without changing schemas.
- [i18n locale list duplicated] → Single source in `packages/shared`, re-exported by `internationalization`; add a test that catalog name schemas require every locale.
- [Home-grown Zod DTO helper] → Tiny and tested; replace with `nestjs-zod` once it supports Nest 12.
- [Business hour/shift times without timezone] → Store an IANA timezone per business (default `Europe/Kyiv`) so local times map to instants unambiguously. 
- [Shared package size grows, mobile imports it whole] → Per-domain files and named exports allow tree shaking; tsup already emits ESM.

## Migration Plan

Nothing to migrate: there is no data and no consumer yet. Rollout is additive in `packages/shared` and `apps/api`; rollback is reverting the commit(s). The persistence change will add migrations separately.

## Open Questions

- Should a business be able to have several locations (chains)? Specs assume one for now; the schema keeps `business_locations` as its own entity so that can change without breaking ids.
- Currency: assume `UAH` as the default and a per-business currency code; confirm before pricing UI.
