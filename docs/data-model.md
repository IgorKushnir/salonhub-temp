# Data model

Contracts are Zod schemas in `packages/shared/src/schemas`; every TypeScript type is inferred from
them. The API stores the same fields, with the same `snake_case` names, in PostgreSQL through the
TypeORM entities in `apps/api/src/database/entities`. A database test compares the columns and
their nullability with the contracts, so the two cannot drift apart.

## Entities

| Area                  | Tables                                                                            |
| --------------------- | --------------------------------------------------------------------------------- |
| Identity              | `users`, `auth_identities`, `otp_codes`, `sessions`                               |
| Businesses            | `businesses`, `business_locations`, `business_working_hours`, `moderation_events` |
| Places and media      | `cities`, `districts`, `media`                                                    |
| Catalog               | `categories` → `procedure_groups` → `procedure_templates`                         |
| Procedures            | `procedures`                                                                      |
| Staff                 | `employees`, `employee_invites`, `employee_procedures`                            |
| Schedule              | `employee_shifts`, `employee_shift_templates`, `time_off`                         |
| Clients and bookings  | `clients`, `appointments`                                                         |
| Reminders             | `reminder_settings`, `notifications`                                              |
| Reviews and favorites | `reviews`, `favorites`                                                            |

- A user may own many businesses. A business has one `OWNER` employee and at most one location.
- A user has a first name and an optional last name (Google and Apple may not give one).
  `email_verified_at` is set only when the owner proved the email. A deleted account that has
  history keeps its row with `deleted_at` set and no personal data; every other account needs an
  email or a phone (`ck_users_contact`).
- `clients` are per business: the same person has a separate record in each.
- `appointments` copy price, currency, duration and buffer at booking, so later edits do not
  change history. Nothing an appointment references can be deleted.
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

Partial and expression indexes:

| Index                                 | Rule                                      |
| ------------------------------------- | ----------------------------------------- |
| `uq_employees_owner`                  | One `OWNER` per business                  |
| `uq_users_email`, `uq_clients_email`  | Email is unique regardless of letter case |
| `uq_clients_phone`, `uq_clients_user` | Unique per business when present          |
| `uq_media_singleton`                  | One `LOGO`, `COVER` or `AVATAR` per owner |

`moderation_events` is insert-only (a trigger refuses updates and deletes). A location's district
must belong to its city (a composite foreign key).

The API answers unique (`23505`), exclusion (`23P01`) and foreign-key (`23503`) violations with
HTTP 409 and the code `UNIQUE_CONFLICT`, `OVERLAP_CONFLICT` or `REFERENCE_CONFLICT`.

## Money and currency

Amounts are integers in minor units (`80000` is 800.00 UAH). The currency is stored on the business
and copied onto each appointment. To add a currency:

1. Add its code to `SUPPORTED_CURRENCIES` in `packages/shared/src/schemas/common.ts`.
2. Add a migration that recreates `ck_businesses_currency` and `ck_appointments_currency` with the
   new list. The database tests fail until you do.
3. `formatMoney` assumes two decimal places; adjust it if the currency differs.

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
