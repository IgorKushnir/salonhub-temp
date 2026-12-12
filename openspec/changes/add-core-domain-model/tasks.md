# Tasks

## 1. Shared foundations

- [ ] 1.1 Move the locale tuple (`en`, `ua`) and `Locale` type to `packages/shared`, re-export it from `packages/internationalization`; verify `pnpm typecheck` and the existing i18n tests still pass
- [ ] 1.2 Add `schemas/common.ts` (uuid, E.164 phone, lower-cased email, slug, ISO datetime, `YYYY-MM-DD` date, `HH:mm` time, money in minor units + currency, geo point, locale-name map, IANA timezone) with `common.test.ts` covering valid and invalid values for each primitive
- [ ] 1.3 Add `types/` helpers (`Paginated<T>`, `ApiError`, `Id`) and export `schemas` and `types` from the `@salonhub/shared` root; verify `pnpm --filter @salonhub/shared build` emits CJS, ESM and `.d.ts`, and that the root bundle imports no React or Nest code

## 2. Identity and sessions

- [ ] 2.1 Add `schemas/identity.ts`: user, create/update user, auth identity, OTP request/verify, session, refresh request/response, plus a server-only `UserRecordSchema` with `password_hash`; verify tests for the contact-required, E.164, locale, password-length and no-`password_hash`-in-public-shape scenarios
- [ ] 2.2 Add OTP and refresh-token rule helpers (TTL 10 min, 5 attempts, rotation/reuse) as pure functions with unit tests for expiry, attempt limit, reuse and rotated-token reuse

## 3. Business, locations, media

- [ ] 3.1 Add `schemas/business.ts`: enums, business, create/update, phones, social links, booking settings with defaults, timezone, working hours, rating aggregate fields; verify tests for slug format, status enum, lead/horizon bounds, inverted hours and closed days
- [ ] 3.2 Add `canTransitionBusinessStatus` and the transition map; verify a test for every allowed and a sample of illegal transitions
- [ ] 3.3 Add moderation event schemas (reason required for `REJECT` and `HIDE`); verify the tests for both required-reason cases
- [ ] 3.4 Add `schemas/location.ts`: city, district, business location with geo bounds and city/district consistency, list query by city, district and distance; verify tests for missing translation, bad coordinates and district of another city
- [ ] 3.5 Add `schemas/media.ts`: kind/owner compatibility, variants, sort; verify tests for avatar-on-business, unknown kind and singleton kinds metadata

## 4. Catalog and procedures

- [ ] 4.1 Add `schemas/catalog.ts`: category, procedure group, procedure template with all-locale names, ASCII slug and optional suggested duration; verify tests for missing `ua` name, non-ASCII slug and orphan template
- [ ] 4.2 Add `schemas/procedure.ts`: procedure with price-type rules, template-or-custom-name, status, online booking; verify tests for zero duration, `FREE` with price, no name and no template

## 5. Staff and scheduling

- [ ] 5.1 Add `schemas/employee.ts`: employee, roles, invite (token, status, 7-day expiry helper), employee procedure with overrides; verify tests for roles, invite expiry and override shape
- [ ] 5.2 Add `schemas/schedule.ts`: shift, weekly template, time off with end-after-start; add a pure `shiftsOverlap` helper; verify tests for overlapping shifts, inverted times and template validation

## 6. Clients, appointments, reminders, reviews, favorites

- [ ] 6.1 Add `schemas/client.ts`: client contract with name-required and optional unique-per-business contact fields; verify tests for missing name and public view without notes
- [ ] 6.2 Add `schemas/appointment.ts`: appointment, create (online and manual variants), status transition helper, time ordering `starts_at < ends_at <= buffer_end_at`, price/duration snapshot fields; verify tests for ordering, transitions and completion-before-start
- [ ] 6.3 Add `schemas/reminder.ts`: reminder settings (offsets, channels, roles) and notification record with status; verify tests for offsets bounds and uniqueness and status enum
- [ ] 6.4 Add `schemas/review.ts` (rating 1–5, text length, reply) and `schemas/favorite.ts`; verify tests for rating bounds and text limit

## 7. Backend DTOs

- [ ] 7.1 Add `apps/api/src/common/zod/` with `createZodDto` and a global `ZodValidationPipe` that returns 400 with issue paths; add unit tests for a valid body, an invalid body and a transformed (`coerce`/default) body, then register the pipe in `main.ts`
- [ ] 7.2 Add DTO classes per domain under `apps/api/src/<domain>/dto/` extending `createZodDto(...)` from the shared schemas (create, update, query and response); verify `pnpm --filter @salonhub/api typecheck` and a test that every DTO exposes its schema
- [ ] 7.3 Wire `apps/api` tests: replace the placeholder `test` script with Vitest (or the repo's test runner) and verify `pnpm test` runs the API tests

## 8. Persistence handoff and docs

- [ ] 8.1 Write `docs/data-model.md`: entity list, unique indexes, the `btree_gist` exclusion constraint SQL from design.md, PostGIS geography column, denormalized aggregates; verify the SQL parses with `psql` against the docker Postgres (`docker/compose.yml`) once and record the result
- [ ] 8.2 Update `CLAUDE.md` with a short note on `snake_case` wire format, money in minor units, and "types are inferred from schemas; DTOs extend `createZodDto`"; verify the rules read consistently with the existing ones

## 9. Integration check

- [ ] 9.1 Run `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build` from the repo root and verify all tasks succeed
- [ ] 9.2 Import `@salonhub/shared` from `apps/api` (CJS) and `apps/web` (ESM) with a smoke test each, verifying the same schema parses a sample business in both
- [ ] 9.3 Run `openspec validate add-core-domain-model --strict` and verify it reports no errors
