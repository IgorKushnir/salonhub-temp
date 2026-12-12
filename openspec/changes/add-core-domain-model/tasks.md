# Tasks

Scope is contracts and persistence only (no endpoints or UI). In each domain group, the **Shared** task is the frontend/mobile side (Zod schemas and inferred types in `packages/shared`, consumed by web and mobile) and the **Backend** task is the API side (DTOs, TypeORM entities, migration, database rules). Every task lands its own tests.

## 1. Foundations

- [ ] 1.1 Shared: common primitives and the locale tuple
  - **Description:** One set of building blocks that every schema uses, so ids, phones, slugs, money and times are validated identically on web, mobile and the API.
  - **Required changes:**
    - Move the `en`/`ua` locale tuple and `Locale` type to `packages/shared`; re-export from `packages/internationalization`.
    - Add `schemas/common.ts`: uuid, E.164 phone, lower-cased email, slug, ISO datetime, `YYYY-MM-DD` date, `HH:mm` time, IANA timezone, geo point, locale-name map, money in minor units, `SUPPORTED_CURRENCIES = ['UAH']` with currency code.
    - Add `types/` helpers (`Paginated<T>`, `ApiError`) and export `schemas` and `types` from the `@salonhub/shared` root.
  - **Acceptance criteria:**
    - `common.test.ts` has at least one valid and one invalid case for each primitive and passes.
    - `pnpm --filter @salonhub/shared build` emits CJS, ESM and `.d.ts`; the root bundle imports no React, Nest or `next-intl` (checked by grep on `dist`).
    - `pnpm typecheck` and the existing i18n tests pass after the locale move.

- [ ] 1.2 Backend: Zod DTO helper, validation pipe, TypeORM setup and PostGIS
  - **Description:** Infrastructure the rest of the backend tasks build on.
  - **Required changes:**
    - Add `apps/api/src/common/zod/` with `createZodDto` and a global `ZodValidationPipe` returning 400 with issue paths; register it in `main.ts`.
    - Switch `docker/compose.yml` to a PostGIS image; add `typeorm`, `@nestjs/typeorm`, `pg`.
    - Add `src/database/data-source.ts`, `DatabaseModule` (`synchronize: false`), scripts `migration:run`, `migration:revert`, `migration:generate`, `seed`, `test:db`.
    - Replace the placeholder API `test` script with Vitest.
  - **Acceptance criteria:**
    - Unit tests cover a valid body, an invalid body (400 with `path`) and a defaulted/coerced body, and pass.
    - `docker compose up -d` is healthy and `SELECT postgis_version()` returns a row.
    - `migration:run` on an empty database succeeds and a second run reports nothing to do.
    - `pnpm test` runs API tests without a database; `pnpm --filter @salonhub/api test:db` runs against docker Postgres.

## 2. Identity

Specs: [users](specs/user/users/spec.md), [user-editing](specs/user/user-editing/spec.md), [user-preview](specs/user/user-preview/spec.md), [auth-identities](specs/auth-identity/auth-identities/spec.md), [otp-codes](specs/otp-code/otp-codes/spec.md), [sessions](specs/session/sessions/spec.md).

- [ ] 2.1 Shared: identity schemas and rules
  - **Description:** Contracts for accounts, sign-in identities, OTP and sessions, plus the pure rules (OTP and refresh-token checks).
  - **Required changes:**
    - `schemas/identity.ts`: user (private and public views), create/update user, auth identity, OTP request/verify, session, refresh request/response; server-only `UserRecordSchema` with `password_hash` that is not exported from the client entry.
    - Pure helpers: OTP validity (TTL 10 min, 5 attempts, single use) and refresh-token reuse detection.
  - **Acceptance criteria:**
    - Tests cover: contact required, E.164, lower-cased email, unsupported locale, 5-char password rejected, no `password_hash` key in public/private shapes, OTP expired / attempt limit / reuse, rotated-token reuse.
    - `UserRecordSchema` is not reachable from `@salonhub/shared` (a test asserts the export is absent).

- [ ] 2.2 Backend: identity DTOs, entities and migration
  - **Description:** Store accounts and sessions and expose DTOs derived from the shared schemas.
  - **Required changes:**
    - DTOs under `apps/api/src/user|auth|session/dto/`; entities `users`, `auth_identities`, `otp_codes`, `sessions`; one migration.
    - Unique indexes: email, phone, (provider, provider_subject).
    - Argon2id password hashing helper; tokens and OTPs stored as hashes only.
  - **Acceptance criteria:**
    - DB tests: duplicate email (case-insensitive), duplicate phone and duplicate (provider, subject) each fail with SQLSTATE `23505`.
    - Hashing test: stored value differs from input and verifies; no entity column holds a plain password, token or code.
    - `migration:revert` then `migration:run` succeeds.

## 3. Businesses, places and media

Specs: [businesses](specs/business/businesses/spec.md), [business-editing](specs/business/business-editing/spec.md), [business-status](specs/business/business-status/spec.md), [business-listing](specs/business/business-listing/spec.md), [business-preview](specs/business/business-preview/spec.md), [moderation-events](specs/moderation-event/moderation-events/spec.md), [working-hours](specs/working-hour/working-hours/spec.md), [cities](specs/city/cities/spec.md), [districts](specs/district/districts/spec.md), [locations](specs/location/locations/spec.md), [location-editing](specs/location/location-editing/spec.md), [location-search](specs/location/location-search/spec.md), [media-uploads](specs/media/media-uploads/spec.md), [media-editing](specs/media/media-editing/spec.md), [media-previews](specs/media/media-previews/spec.md).

- [ ] 3.1 Shared: business, location and media schemas
  - **Description:** Contracts for businesses and everything that hangs off them, including the status lifecycle.
  - **Required changes:**
    - `schemas/business.ts`, `location.ts`, `media.ts`: enums, create/update/read/query variants, booking settings with defaults, currency and timezone, working hours, moderation event, city/district with i18n names, geo bounds, media kind/owner compatibility.
    - `canTransitionBusinessStatus` and the transition map.
  - **Acceptance criteria:**
    - Tests cover each scenario in the listed specs, including: invalid slug, `DRAFT→PUBLISHED` rejected, all six allowed transitions accepted, inverted hours, duplicate weekday, lead/horizon bounds, `USD` rejected, `Mars/Base` rejected, district of another city, latitude 120, avatar on a business, reason required for `REJECT` and `HIDE`.
    - Every non-trivial schema exposes an inferred type; no hand-written duplicates (lint check or grep in review).

- [ ] 3.2 Backend: business, location and media entities and migration
  - **Description:** Persist businesses, places and media with the integrity rules.
  - **Required changes:**
    - Entities and one migration for `cities`, `districts`, `businesses`, `business_locations` (unique `business_id`, `geography(Point, 4326)` + GiST index), `business_working_hours`, `media`, `moderation_events` (insert-only).
    - DTOs for create/update/query/read; status-transition service guard using the shared helper; submission prerequisite check.
  - **Acceptance criteria:**
    - DB tests: duplicate slug rejected; one user owns two businesses; second location for a business rejected; radius query returns only points within 3 km, nearest first.
    - Unit tests: submitting without location, working hours or active procedure is rejected; moderation events cannot be updated.
    - `migration:revert` then `migration:run` succeeds.

## 4. Catalog and procedures

Specs: [categories](specs/category/categories/spec.md), [category-listing](specs/category/category-listing/spec.md), [procedure-groups](specs/procedure-group/procedure-groups/spec.md), [procedure-templates](specs/procedure-template/procedure-templates/spec.md), [procedures](specs/procedure/procedures/spec.md), [procedure-editing](specs/procedure/procedure-editing/spec.md), [procedure-deletion](specs/procedure/procedure-deletion/spec.md), [procedure-listing](specs/procedure/procedure-listing/spec.md).

- [ ] 4.1 Shared: catalog and procedure schemas
  - **Description:** Contracts for the catalog tree and business procedures, including price rules.
  - **Required changes:**
    - `schemas/catalog.ts`: category, group, template with all-locale names, ASCII slug, `sort`, `is_active`, suggested duration; tree read model.
    - `schemas/procedure.ts`: create/update/read/query, price-type rules, template-or-custom-name, status.
  - **Acceptance criteria:**
    - Tests: missing `ua` name, non-ASCII slug, orphan template, zero duration, `FREE` with price, `FIXED` without price, no template and no custom name, custom name without template defaults to `PENDING`.

- [ ] 4.2 Backend: catalog and procedure entities and migration
  - **Description:** Persist the catalog and procedures, with deletion rules.
  - **Required changes:**
    - Entities and migration for `categories`, `procedure_groups`, `procedure_templates` (jsonb names, unique slug per parent) and `procedures` (`CHECK` constraints from shared enums).
    - Delete-or-deactivate logic for procedures; client-facing listing query.
  - **Acceptance criteria:**
    - DB tests: sibling slug uniqueness (same slug allowed under different parents), price/type `CHECK` rejects `FREE` with a price.
    - Unit tests: deleting a procedure with appointments is refused (409); an unused one is deleted with its assignments; listing excludes `PENDING`/`INACTIVE`/offline procedures.

## 5. Staff and scheduling

Specs: [employees](specs/employee/employees/spec.md), [employee-editing](specs/employee/employee-editing/spec.md), [employee-listing](specs/employee/employee-listing/spec.md), [employee-invites](specs/employee-invite/employee-invites/spec.md), [employee-procedures](specs/employee-procedure/employee-procedures/spec.md), [shifts](specs/shift/shifts/spec.md), [shift-availability](specs/shift/shift-availability/spec.md), [shift-templates](specs/shift-template/shift-templates/spec.md), [time-off-entries](specs/time-off/time-off-entries/spec.md).

- [ ] 5.1 Shared: staff and schedule schemas and rules
  - **Description:** Contracts for staff, invites and schedules, plus pure helpers for overlaps and availability.
  - **Required changes:**
    - `schemas/employee.ts`: employee, role, invite (7-day expiry helper), employee procedure with overrides.
    - `schemas/schedule.ts`: shift, weekly template, time off; `shiftsOverlap` and a pure `computeAvailability` (hours ∩ shifts − time off − appointments with buffers).
  - **Acceptance criteria:**
    - Tests: overlapping shifts, end before start, invite expiry at exactly 7 days, override shape, availability for the "shift outside opening hours", "vacation blocks Tuesday" and "buffer then back-to-back" scenarios.

- [ ] 5.2 Backend: staff and schedule entities and migration
  - **Description:** Persist staff and schedules and implement generation and conflict checks.
  - **Required changes:**
    - Entities and migration for `employees` (partial unique index: one `OWNER` per business), `employee_invites`, `employee_procedures` (unique pair), `employee_shifts`, `employee_shift_templates`, `time_off`.
    - Shift generation from a template that skips manually edited shifts; conflict check against scheduled appointments; role permission guard helper.
  - **Acceptance criteria:**
    - DB tests: second `OWNER` rejected; duplicate (employee, procedure) rejected.
    - Unit tests: generating Mon–Fri for a month yields one shift per weekday and keeps a manual shift; time off over an appointment fails and returns the appointment; an `EMPLOYEE` editing a colleague's shift is forbidden.

## 6. Clients and appointments

Specs: [clients](specs/client/clients/spec.md), [client-preview](specs/client/client-preview/spec.md), [client-deletion](specs/client/client-deletion/spec.md), [appointments](specs/appointment/appointments/spec.md), [appointment-double-booking](specs/appointment/appointment-double-booking/spec.md), [appointment-status-changes](specs/appointment/appointment-status-changes/spec.md).

- [ ] 6.1 Shared: client and appointment schemas
  - **Description:** Contracts for the CRM client and appointments with their status rules.
  - **Required changes:**
    - `schemas/client.ts` (staff and client views, notes only in the staff view); `schemas/appointment.ts` (create online/manual variants, snapshot fields, `starts_at < ends_at <= buffer_end_at`), `canTransitionAppointmentStatus`.
  - **Acceptance criteria:**
    - Tests: missing client name, client view has no `notes`, inverted times, `ends_at == buffer_end_at` accepted, completing before start rejected, changing a final status rejected.

- [ ] 6.2 Backend: clients, appointments and the exclusion constraint
  - **Description:** Persist clients and appointments and guarantee no double booking in the database.
  - **Required changes:**
    - Entities and migration for `clients` (partial unique phone and email per business) and `appointments`.
    - Hand-written migration section: `btree_gist` extension and `EXCLUDE USING gist (employee_id WITH =, tstzrange(starts_at, buffer_end_at, '[)') WITH &&) WHERE (status <> 'CANCELLED')`.
    - Online-booking client matching (reuse by user, then phone/email, else create); error filter mapping `23505`, `23P01`, `23503` to HTTP 409.
  - **Acceptance criteria:**
    - DB tests: overlap rejected (`23P01`); back-to-back at buffer end accepted; cancelled frees the slot; two concurrent inserts for one slot → exactly one succeeds; duplicate client phone rejected.
    - Unit tests: filter returns 409 with a stable error code for each of the three Postgres codes; deleting a client with appointments is refused or anonymized per spec.

## 7. Reminders and notifications

Specs: [reminder-settings](specs/reminder-setting/reminder-settings/spec.md), [notification-scheduling](specs/notification/notification-scheduling/spec.md), [notifications](specs/notification/notifications/spec.md).

- [ ] 7.1 Shared: reminder and notification schemas
  - **Description:** Contracts for reminder settings and the notification record.
  - **Required changes:** `schemas/reminder.ts` with offsets, channels, roles, notification record and status; a pure `planReminders(appointment, settings, now)` helper.
  - **Acceptance criteria:** Tests: offset 0 and negative rejected, duplicate offsets rejected, offsets over 10 080 rejected, `planReminders` skips past offsets (booking in 1 hour with `[1440, 120]` returns none) and returns one per offset and channel otherwise.

- [ ] 7.2 Backend: reminder settings and notification outbox
  - **Description:** Persist settings and the outbox, and plan/cancel notifications with appointment changes.
  - **Required changes:** Entities and migration for `reminder_settings` and `notifications`; service that plans reminders on booking and cancels pending ones on cancel/reschedule; locale-aware template selection with `en` fallback.
  - **Acceptance criteria:** Tests: booking creates the expected rows; cancelling sets pending rows to `CANCELLED`; a `ua` recipient gets the `ua` template and an unknown locale falls back to `en`; a sent notification is not selected for sending again.

## 8. Reviews and favorites

Specs: [reviews](specs/review/reviews/spec.md), [review-replies](specs/review/review-replies/spec.md), [review-moderation](specs/review/review-moderation/spec.md), [review-ratings](specs/review/review-ratings/spec.md), [favorites](specs/favorite/favorites/spec.md), [favorite-listing](specs/favorite/favorite-listing/spec.md), [favorite-deletion](specs/favorite/favorite-deletion/spec.md).

- [ ] 8.1 Shared: review and favorite schemas
  - **Description:** Contracts for reviews, replies and favorites.
  - **Required changes:** `schemas/review.ts` (rating 1–5, text ≤ 2000, reply, status, moderation reason) and `schemas/favorite.ts`; pure `recalculateRating` helper.
  - **Acceptance criteria:** Tests: rating 0 and 6 rejected, 2001-char text rejected, reason required to hide, `recalculateRating([3, 5])` returns 4.0 with count 2, empty list returns 0 and 0.

- [ ] 8.2 Backend: reviews and favorites entities and migration
  - **Description:** Persist reviews and favorites and keep the rating aggregate consistent.
  - **Required changes:** Entities and migration for `reviews` (unique `appointment_id`) and `favorites` (unique pair); review creation guard (completed, own appointment); aggregate update in the same transaction as the review write; favorites only for published businesses.
  - **Acceptance criteria:** DB/unit tests: second review for an appointment rejected; review of a `SCHEDULED` appointment rejected; another user's review forbidden; adding a 5-star review to a business with one 3-star review gives `rating_avg` 4.0 and count 2; hiding it restores 3.0 and 1; duplicate favorite is a no-op; favorite of a `DRAFT` business rejected.

## 9. Seed, docs and integration

- [ ] 9.1 Backend: idempotent seed for cities and catalog
  - **Description:** Make a new environment usable.
  - **Required changes:** Seed script for supported cities (at least Kyiv, Lviv, Odesa, Kharkiv, Dnipro) with districts for Kyiv, and a minimal catalog (categories, groups, templates) with `en` and `ua` names.
  - **Acceptance criteria:** Running the seed twice leaves identical row counts; every seeded name has both locales; `pnpm --filter @salonhub/api seed` exits 0.

- [ ] 9.2 Docs: data model and project rules
  - **Description:** Make the model discoverable and keep future work consistent.
  - **Required changes:**
    - `docs/data-model.md`: entity overview, key constraints (exclusion SQL, partial indexes), money and currency and how to add a currency, how to create and run a migration.
    - `CLAUDE.md`: `snake_case` wire format and entity properties, money in minor units, types inferred from schemas, DTOs extend `createZodDto`, never use `synchronize`, every schema change needs a migration.
  - **Acceptance criteria:** Every command in `docs/data-model.md` runs as written on a clean checkout; `CLAUDE.md` has no rule contradicting an existing one.

- [ ] 9.3 Integration check
  - **Description:** Confirm the pieces work together.
  - **Required changes:** Add smoke tests importing `@salonhub/shared` from `apps/api` (CJS) and `apps/web` (ESM).
  - **Acceptance criteria:**
    - From the repo root `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` and the `test:db` suite all pass.
    - Both smoke tests parse the same sample business with the same schema.
    - `openspec validate add-core-domain-model --strict` reports no errors.
