# Design

## Context

- `packages/shared` already exposes a framework-free root entry (`src/index.ts` → `types`, `schemas`) built with tsup to CJS and ESM, and React-only subpaths (`./components`, `./queries`) consumed as source. Today it holds only a sample `loginSchema` and `HealthResponse`.
- `apps/api` is NestJS 12 (CommonJS, `moduleResolution: Node`) and imports types from `@salonhub/shared` through the built `dist`. It has no DTOs, validation pipe, ORM or database yet. `docker/compose.yml` runs `postgres:17-alpine`, which has no PostGIS.
- Web (Next.js) and a future mobile app must consume the same contracts. The repo rule is: validation schemas are Zod, in `packages/shared/schemas`; types are inferred from them; non-schema types live in `packages/shared/types`.
- Supported locales are `en` and `ua`, defined in `packages/internationalization`. See `proposal.md` for motivation and `specs/` for requirements.

## Goals / Non-Goals

**Goals:**
- One Zod schema per entity and per operation shape, with every TypeScript type inferred from it.
- Backend DTOs that cannot drift from the schemas.
- Contracts usable from React Native/mobile: no Node, DOM, React or Nest imports in the root entry.
- Write down cross-field and cross-entity rules and implement the ones that must live in the database (notably the exclusion constraint) as migrations.

**Non-Goals:**
- Query/repository services, controllers and business logic beyond what the persistence layer needs.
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

### 8. Double-booking guarantee is a database constraint
A migration creates, on `appointments`:
```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE appointments ADD CONSTRAINT appointments_no_overlap
  EXCLUDE USING gist (employee_id WITH =, tstzrange(starts_at, buffer_end_at, '[)') WITH &&)
  WHERE (status <> 'CANCELLED');
```
Half-open ranges let a booking start exactly when the previous buffer ends. Cancelled rows are excluded so slots are reusable. The API maps the resulting `exclusion_violation` (SQLSTATE `23P01`) to HTTP 409. The Zod schema enforces only `starts_at < ends_at <= buffer_end_at`.
- *Alternative:* app-level locking or a serializable check-then-insert. Rejected: still racy across instances.
- Consider whether `NO_SHOW` and `COMPLETED` should keep blocking their range; yes, they stay in the constraint (they occurred in that time).

### 9. Database rules implemented in migrations
- `businesses.slug` unique; `employees` partial unique index so a business has one `OWNER`; `reviews.appointment_id` unique; `favorites (user_id, business_id)` unique; `auth_identities (provider, provider_subject)` unique; `clients (business_id, phone)` and `(business_id, email)` partial unique indexes.
- `business_locations.business_id` unique (one address per business); `businesses.owner_id` is a plain foreign key, so one user may own many businesses.
- `business_locations.geo` is PostGIS `geography(Point, 4326)` with a GiST index; the contract uses `{ lng, lat }`.
- Tokens and OTPs are stored as hashes only; `password_hash` uses a memory-hard hash (argon2id).
- `rating_avg` and `reviews_count` are denormalized on `businesses`, updated in the same transaction as the review write.

### 10. TypeORM with explicit migrations
- Entities live in `apps/api/src/database/entities`, one file per table, with decorators (so `shared` stays decorator-free). Entity property names are `snake_case` so they equal the wire format and no mapper is needed.
- `synchronize` is always `false`. Migrations are SQL-first TypeScript files in `src/database/migrations`, generated with `typeorm migration:generate` where the ORM can express the change and written by hand where it cannot (`EXCLUDE` constraint, `btree_gist`/`postgis` extensions, partial unique indexes, GiST index). Every migration has a working `down`.
- A `data-source.ts` serves both the Nest app and the TypeORM CLI. The CLI runs against compiled output (`dist`) so no `ts-node` is needed; scripts: `migration:run`, `migration:revert`, `migration:generate`, `seed`.
- Enums are stored as PostgreSQL native enums or `text` with `CHECK` constraints generated from the shared enum arrays; chosen: `text` + `CHECK`, because altering native enums in migrations is painful.
- Integration tests run against the docker Postgres (`DATABASE_URL`), in a separate `test:db` script so the default `pnpm test` needs no database.
- *Alternatives:* Prisma or Drizzle (better typing, but TypeORM was chosen by the team, and Nest integration is first-class); `synchronize: true` (rejected: unsafe and cannot create the exclusion constraint).
- `docker/compose.yml` switches to a PostGIS image (`postgis/postgis:17-3.5-alpine`).

### 11. Money and currency
Amounts are integers in minor units (kopiykas for UAH). Currency is an ISO 4217 code stored on the business (`businesses.currency`, default `UAH`) and copied onto procedures' effective price and appointments at booking time. The supported set is a single exported array, `SUPPORTED_CURRENCIES = ['UAH']`; the schema validates against it, so adding a currency is a one-line change plus its display formatting. No exchange rates or multi-currency carts.

### 12. One owner, many businesses; one address per business
The owner is a user (`businesses.owner_id`) and may own any number of businesses; each business has its own `OWNER` employee row. A business has exactly one location (`business_locations.business_id` unique), required before review.

### 13. Polymorphic media is validated, not foreign-keyed
`media (owner_type, owner_id)` cannot have a DB foreign key. The schema validates owner type against kind; the service verifies the owner exists. 

## Risks / Trade-offs

- [Scope: ~25 entities in one change] → Tasks are grouped by domain area so they can land as separate commits; each group ends green on typecheck and tests.
- [Contract and table drift] → A DB integration test inserts a sample of every contract-valid entity, and migrations are checked by running `migration:run` then `migration:generate` to confirm no pending diff.
- [`snake_case` on the wire is un-idiomatic in TypeScript] → Accepted for traceability; a mapper can be added at the client boundary without changing schemas.
- [i18n locale list duplicated] → Single source in `packages/shared`, re-exported by `internationalization`; add a test that catalog name schemas require every locale.
- [Home-grown Zod DTO helper] → Tiny and tested; replace with `nestjs-zod` once it supports Nest 12.
- [Business hour/shift times without timezone] → Store an IANA timezone per business (default `Europe/Kyiv`) so local times map to instants unambiguously. 
- [Shared package size grows, mobile imports it whole] → Per-domain files and named exports allow tree shaking; tsup already emits ESM.

## Migration Plan

There is no existing data. Rollout is additive in `packages/shared` and `apps/api`; developers run `docker compose up` (new PostGIS image; existing local volumes from the old image should be recreated) and `pnpm --filter @salonhub/api migration:run`. Rollback is `migration:revert` plus reverting the commits.

## Open Questions

None blocking. Resolved with the team: persistence is included here, an owner may have several businesses, a business has exactly one address, and `UAH` is the only currency for now (kept extensible).
