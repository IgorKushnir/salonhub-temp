# Data model

Contracts are Zod schemas in `packages/shared/src/schemas`; every TypeScript type is inferred from
them. The API stores the same fields, with the same `snake_case` names, in PostgreSQL through the
TypeORM entities in `apps/api/src/database/entities`. A database test compares the columns and
their nullability with the contracts, so the two cannot drift apart.

## Entities

| Area                  | Tables                                                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Identity              | `users`, `auth_identities`, `otp_codes`, `sessions`, `admin_invites`                                                            |
| Businesses            | `businesses`, `business_locations`, `business_working_hours`, `business_slug_redirects`, `business_search`, `moderation_events` |
| Places and media      | `cities`, `districts`, `media`                                                                                                  |
| Catalog               | `categories` → `procedure_groups`, `catalog_suggestions`                                                                        |
| Procedures            | `procedures`                                                                                                                    |
| Staff                 | `employees`, `employee_invites`, `employee_procedures`                                                                          |
| Schedule              | `employee_shifts`, `employee_shift_templates`, `time_off`                                                                       |
| Clients and bookings  | `clients`, `appointments`                                                                                                       |
| Reminders             | `reminder_settings`, `notifications`                                                                                            |
| Reviews and favorites | `reviews`, `favorites`                                                                                                          |

- A user may own many businesses. A business has one `OWNER` employee and at most one location.
- Deleting a business removes it with everything in it, unless an appointment, a review or a
  moderation record refers to it. Then the row stays with `deleted_at` set and the status `HIDDEN`
  (`ck_businesses_deleted`), so public queries, which ask for `PUBLISHED`, never see it. Queries
  that find a business by its id or owner must ignore rows with `deleted_at`. `media` has no foreign
  key to its owner, so its rows are removed by the service.
- A user has a first name and an optional last name (Google and Apple may not give one).
  `email_verified_at` is set only when the owner proved the email. A deleted account that has
  history keeps its row with `deleted_at` set and no personal data; every other account needs an
  email or a phone (`ck_users_contact`).
- `users.is_admin` marks an admin of SalonHub (see `docs/admin.md`). It changes only by accepting an
  admin invite, by removal and by deleting the account; a deleted user is never an admin
  (`ck_users_admin_deleted`). `admin_invites` keep the hash of the token, and who created
  (`created_by`, empty for the server command) and accepted them.
- A business is public only while it is `PUBLISHED`, which needs the approval of an admin:
  `DRAFT` or `REJECTED` → `PENDING_REVIEW` → `PUBLISHED` or `REJECTED`. `submitted_at` is the time it
  last began to wait and orders the list of the admins; a waiting business always has it
  (`ck_businesses_submitted`). Changing the name, description or main category of a public business
  (`REVIEWED_BUSINESS_FIELDS`) returns it to `PENDING_REVIEW` in the same statement. All other
  changes are public at once.
- The owner may hide a public business and show it again (`PUBLISHED` ↔ `HIDDEN`) without an
  approval. Two things limit that:
  - `has_unapproved_changes` is set when a field of `REVIEWED_BUSINESS_FIELDS` changes while the
    business is hidden. Showing it then leads to `PENDING_REVIEW`. An admin clears the mark by
    approving or showing the business.
  - A business is hidden by an admin when it is `HIDDEN` and its latest moderation event is `HIDE`.
    Only an admin can show it. What the owner does is not in `moderation_events`, and an admin
    cannot show a business that its owner has hidden.
- `published_at` is the time of the first approval and never changes afterwards, so hiding does not
  make a business new again.
- `business_slug_redirects` keeps the earlier web addresses of a business that has been public. They
  are not reserved: a public business with that slug comes first, and the last business that had an
  address owns it.
- `clients` are per business: the same person has a separate record in each. Only the first name is
  required. Deleting a client with appointments keeps the row with `deleted_at` set, the first name
  `Deleted client` and no personal data (`ck_clients_deleted`), and removes the notifications of
  their visits, which contain the name and contact. Lists, searches, requests by id and checks of
  sent ids must ignore rows with `deleted_at`. Without appointments the row is really removed.
- Texts that people read in order, such as client names, are sorted with `COLLATE "uk-x-icu"`. The
  database itself compares letters by their codes and would put "Ірина" before "Анна".
- A review belongs to one visit, and only the account that booked that visit online may write it
  (`appointments.created_by`, never the client record, whose link to an account may rest on a phone
  that was never proved). A deleted reply keeps its text and `replied_at` and sets
  `reply_deleted_at`; responses treat it as no reply.
- `appointments` copy price, currency, duration and buffer at booking, so later edits do not
  change history. Nothing an appointment references can be removed.
- The catalog has two levels and is the same for everyone. Every category has a group `other`
  (`sort` 1000), always the last one. A business types the names of its procedures and can only
  suggest a category or a group: `catalog_suggestions` never change the catalog by themselves. An
  admin answers them; `decided_by` is that admin, or empty after their account was deleted.
- A procedure that waits for a suggestion is in a real group all the time: `other` of the category of
  the suggested group, or of `nearest_category_id` for a suggested category. `suggestion_id` links it
  to the suggestion. An approval moves it to the result (for a category, to its group `other`) and
  clears the link; after a rejection the link stays to show the reason. Choosing a group clears it.
  The database cannot check that an approved suggestion has no links, so everything that writes
  `suggestion_id` or answers a suggestion locks first the business, then the suggestion, then the
  procedures.
- `employees.is_active` is separate from `bookable`. An inactive employee has no access to the
  business, gets no messages and cannot be booked. The owner is always active
  (`ck_employees_owner_active`).
- A procedure can have up to three images: `media` with the owner type `PROCEDURE` and the kind
  `GALLERY`. `sort` is the place, 0 to 2. They are removed together with the procedure, but stay,
  unseen, with one that is kept for its history.
- The files of `media` are in Cloudflare R2 under `storage_key`
  (`<owner type>/<owner id>/<random>.webp`), and are read from `NEXT_PUBLIC_MEDIA_URL`. A file is
  stored before its record and removed after the commit that removes the record, so a record never
  points to nothing. Code that deletes owners calls `MediaService.detachAll` in the transaction and
  `removeFiles` after it. A file that could not be removed is only logged.
- Deleting a procedure with appointments, or an employee with appointments or reviews, keeps the row
  with `deleted_at` set. A deleted procedure is always `INACTIVE` (`ck_procedures_deleted`) and a
  deleted employee is never active (`ck_employees_deleted`), so queries for active records need no
  other check. Staff lists, requests by id and checks of sent ids must ignore rows with
  `deleted_at`. Without history the row is really removed.
- Changes of the staff, the procedures and the clients of one business run one after another:
  `BusinessAccessService.enter` locks the business row until the end of the transaction. Bookings
  do not wait for them or for each other (`enterBooking`). `AppointmentService` takes its locks
  always in the same order: business, appointment, employees by id, procedure, clients. An online
  booking takes the code of the guest or the user before all of them.
- `appointments.created_by` is empty only for a visit that a guest booked online, without an account
  (`ck_appointments_creator`). Online bookings and the public free times use the same rule,
  `freeDays`, so only times that were offered can be booked.
- `otp_codes` keep an argon2 hash, never the code. A code belongs to one phone and one `purpose`. A
  code with the purpose `BOOKING` is used up together with the visit, so it survives a refused
  booking. Codes that expired more than a day ago are removed when anyone requests a new one.
- Shapes that contain hashes (`UserRecordSchema`, ...) are exported only from
  `@salonhub/shared/server`. Never import it in web or mobile code.

## Rules the database enforces

An employee can never be booked twice at the same time:

```sql
CONSTRAINT appointments_no_overlap
  EXCLUDE USING gist (employee_id WITH =, tstzrange(starts_at, buffer_end_at, '[)') WITH &&)
  WHERE (status <> 'CANCELLED')
```

The range is half-open, so a booking may start exactly when the previous buffer ends. Shifts of one
employee cannot overlap either (`employee_shifts_no_overlap`).

A trigger (`tr_appointments_lock_employee`) locks the employee before an appointment is written, so
simultaneous bookings of one employee wait for each other and the loser gets `23P01`, not a deadlock.

`ck_media_procedure_sort` and the exclusion `media_procedure_place` allow a procedure three images,
one per place. The exclusion is `DEFERRABLE INITIALLY IMMEDIATE`: to let two images change places,
run `SET CONSTRAINTS media_procedure_place DEFERRED` first in the transaction.

Partial and expression indexes:

| Index                                 | Rule                                                                   |
| ------------------------------------- | ---------------------------------------------------------------------- |
| `uq_businesses_slug`                  | Slug is unique among live businesses                                   |
| `uq_employees_owner`                  | One `OWNER` per business                                               |
| `uq_employees_user`                   | One live record per user and business                                  |
| `uq_employee_invites_pending`         | One `PENDING` invite per employee                                      |
| `uq_catalog_suggestions_pending`      | One equal `PENDING` suggestion per business, regardless of letter case |
| `uq_admin_invites_pending`            | One `PENDING` admin invite per email, regardless of letter case        |
| `ix_businesses_pending_review`        | The list of waiting businesses, not a rule                             |
| `ix_businesses_published`             | New businesses by `published_at`, not a rule                           |
| `ix_appointments_booker`              | The visits a person booked online, not a rule                          |
| `uq_users_email`, `uq_clients_email`  | Email is unique regardless of letter case                              |
| `uq_clients_phone`, `uq_clients_user` | Unique per business when present                                       |
| `uq_media_singleton`                  | One `LOGO`, `COVER` or `AVATAR` per owner                              |

`ck_catalog_suggestions_answer` ties the answer to a suggestion to its status and kind.

`moderation_events` is insert-only (a trigger refuses updates and deletes). A location's district
must belong to its city (a composite foreign key).

The API answers unique (`23505`), exclusion (`23P01`) and foreign-key (`23503`) violations with
HTTP 409 and the code `UNIQUE_CONFLICT`, `OVERLAP_CONFLICT` or `REFERENCE_CONFLICT`.

## Public search

`business_search` has one row per business, in every status: the words of its name, its main
category, its active procedures and their groups and categories, in both languages. It is a
`tsvector` with a GIN index, and every word of a search must begin one of its words.

- Only triggers write to the table. They run when a business, procedure, group or category is
  added, renamed, moved, switched on or off, or removed, whoever does it. No code and no contract
  contains it. If you add a source of words, change the SQL function `business_words` and add a
  trigger, then refill the table in the migration.
- The SQL function `search_words` and `searchWords` in `packages/shared/src/utils/search.ts` split a
  text by the same rules. A test compares them.
- `refresh_business_search` locks the row before it reads the names. Otherwise two procedures saved
  at the same time could lose one of the names.
- A business belongs to a category as its main one or through an active procedure. The search and
  the list of categories of a city share this condition in
  `apps/api/src/business/category-match.ts`.
- The order "popular" is a weighted average with the constants of `POPULAR_START`.

## Money and currency

Amounts are integers in minor units (`80000` is 800.00 UAH). The currency is stored on the business
and copied onto each appointment. To add a currency:

1. Add its code to `SUPPORTED_CURRENCIES` in `packages/shared/src/schemas/common.ts`.
2. Add a migration that recreates `ck_businesses_currency` and `ck_appointments_currency` with the
   new list. The database tests fail until you do.
3. `formatMoney` assumes two decimal places; adjust it if the currency differs.

## City list

`cities` holds every city and settlement (селище) of Ukraine, without villages: 2,442 places. Four
columns are filled by the import and may be empty for a city an admin adds by hand:

| Column         | Content                                                                           |
| -------------- | --------------------------------------------------------------------------------- |
| `katottg_code` | Unique code of the state register, the key for updates                            |
| `region`       | Text that tells places with one name apart: region, then district, then community |
| `center`       | Point where the map starts. Not an address                                        |
| `population`   | Only for ordering. GeoNames gives no value for some places                        |

The rows come from `apps/api/src/database/data/cities.json`, which is generated and committed, so
setup and deployment need no outside site. Sources:

- [KATOTTG](https://mindev.gov.ua/diialnist/rozvytok-mistsevoho-samovriaduvannia/kodyfikator-administratyvno-terytorialnykh-odynyts-ta-terytorii-terytorialnykh-hromad),
  the state register: places, Ukrainian names, hierarchy. Edition of 2026-07-07. Public information.
- [GeoNames](https://download.geonames.org/export/dump/), CC BY 4.0: centers and population. The
  license requires the credit that the map shows.
- [Wikidata](https://www.wikidata.org/), CC0: centers that GeoNames does not have or has wrong, in
  `apps/api/scripts/city-overrides.json`.

To update the list:

1. Download the newest register (`.xlsx`) from the ministry's page, and `UA.zip` and
   `alternatenames/UA.zip` from GeoNames. Unpack the archives.
2. Build the file. Slugs that were given before never change, so keep the previous file in place:

   ```bash
   pnpm --filter @salonhub/api cities:build <register.xlsx> <UA.txt> <alternatenames/UA.txt>
   ```

3. The script prints places without a center. Add them to `city-overrides.json` by register code and
   build again. Update the edition date above and the number of rows in the tests.
4. Run the seed. It adds new places and leaves known ones alone. Places that left the register stay,
   because locations may refer to them.

## Working with the database

First-time setup, from the repository root:

```bash
pnpm install
cp .env.example .env
pnpm docker:up
pnpm --filter @salonhub/shared build
pnpm --filter @salonhub/api migration:run
pnpm --filter @salonhub/api seed
```

If you used this project before PostGIS was added, recreate the old Postgres volume first. That
deletes the local data in it.

Database tests use a separate `<database>_test` database, which they recreate on every run:

```bash
pnpm --filter @salonhub/api test:db
```

All test files share that database, so a test must not depend on what the whole database contains. One
that has to can get its own with `recreateMigratedDatabase()`. Tests that measure time are named
`*-speed.db.test.ts` and run after all others.

### Changing the schema

1. Change the shared schema and the entity.
2. Generate a migration, giving it a name:

   ```bash
   pnpm --filter @salonhub/api migration:generate src/database/migrations/AddSomething
   ```

   It reports "No changes" when the entities already match the database.

3. Export the new file from `src/database/migrations/index.ts` and review its SQL. TypeORM compares
   `CHECK` and `EXCLUDE` constraints by name only and does not see expression indexes or triggers:
   write those changes by hand, in both `up` and `down`.
4. Apply it, and check that it can be undone:

   ```bash
   pnpm --filter @salonhub/api migration:run
   pnpm --filter @salonhub/api migration:revert
   pnpm --filter @salonhub/api migration:run
   ```
