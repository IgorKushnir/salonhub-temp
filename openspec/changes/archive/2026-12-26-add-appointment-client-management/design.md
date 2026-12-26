# Design

## Context

See proposal.md for motivation and `specs/` for behavior. What exists today:

- Tables, entities, contracts and DTOs for clients and appointments. No controller uses them.
- The database prevents double booking (`appointments_no_overlap`), and the trigger `tr_appointments_lock_employee` queues bookings of one employee. The exception filter answers `23P01` with 409 `OVERLAP_CONFLICT`.
- Rules in shared: `snapshotAppointment`, `canTransitionAppointmentStatus`, `computeAvailability`, `isWithinBookingWindow`.
- `NotificationService` has `onBooked`, `onRescheduled` and `onCancelled`, which take the transaction of the caller. Only tests call them.
- `ClientService` has `findOrCreateForUser` for online booking and `remove`, which anonymizes a client with history. Nothing marks such a record, so it would stay in a list.
- `booking_min_lead_minutes` and `booking_max_horizon_days` are stored on the business and already part of `UpdateBusinessSchema`.

This change builds on two planned changes. From `add-business-management`: `BusinessAccessService.actor`, `PATCH /businesses/:id`, `OwnedBusinessDetailsSchema`, `RequireSignIn`, `RadioGroup` and the pages under `/businesses/[business_id]`. From `add-procedure-employee-management`: `GET /procedures` and `GET /employees` with their queries, `procedures.name`, `is_active`, `deleted_at`, `my_role`, `Tabs`. If their names change during implementation, this design follows them.

## Goals / Non-Goals

**Goals:** one service that every way of booking can use, so that booking by clients later adds only its own checks; no server errors when people work on the same visit.

**Non-Goals:** checking shifts and time off for visits made by staff, enforcing the booking window, drag and drop.

## Decisions

### 1. Endpoints

All paths start with `/businesses/:business_id`.

| Method and path                       | Access                | Body → result                                             |
| ------------------------------------- | --------------------- | --------------------------------------------------------- |
| `GET /appointments`                   | staff; employee: own  | `AppointmentQuerySchema` → page of `StaffAppointmentSchema` |
| `POST /appointments`                  | staff; employee: own  | `CreateManualAppointmentSchema` → 201 `StaffAppointmentSchema` |
| `GET /appointments/:id`               | staff; employee: own  | → `StaffAppointmentSchema`                                |
| `PATCH /appointments/:id`             | staff; employee: own  | `UpdateAppointmentSchema` → `StaffAppointmentSchema`      |
| `PATCH /appointments/:id/status`      | staff; employee: own  | `UpdateAppointmentStatusSchema` → `StaffAppointmentSchema` |
| `GET /employees/:id/busy-times?date=` | staff; employee: own  | → `BusyTimeSchema[]`                                      |
| `GET /clients`                        | owner, manager        | `ClientQuerySchema` → page of `ClientListItemSchema`      |
| `POST /clients`                       | owner, manager        | `CreateClientSchema` → 201 `ClientSchema`                 |
| `GET /clients/:id`                    | owner, manager        | → `ClientDetailsSchema`                                   |
| `PATCH /clients/:id`                  | owner, manager        | `UpdateClientSchema` → `ClientSchema`                     |
| `DELETE /clients/:id`                 | owner, manager        | → 204                                                     |

- There is no `DELETE` for appointments. They are history for clients, reviews and reports, and cancelling already frees the time.
- Every query filters by both ids. For an `EMPLOYEE` a condition on `employee_id` is added in one place, so a visit of a colleague gives 404 and never appears in a list.
- Changing the status has its own path, because it has other rules and side effects than changing the data.
- The booking settings need no endpoint: the page uses `PATCH /businesses/:id`.

### 2. Contracts

- `business_id` comes from the path and leaves `CreateClientSchema` and `CreateManualAppointmentSchema`. `CreateOnlineAppointmentSchema` stays as it is for the later change.
- `StaffAppointmentSchema` = appointment + `client` (`id`, names, `phone`, `is_deleted`), `employee` (`id`, names), `procedure` (`id`, `name`) and `creator` (names, `is_deleted`), because the dialog shows who created the visit. The names come with the visit, because the staff lists leave out deleted records.
- `CreateManualAppointmentSchema` takes either `client_id` or `new_client` (`first_name`, optional `last_name` and `phone`), never both.
- `UpdateAppointmentSchema` = the same fields, all optional, with a nullable `comment`. It replaces `RescheduleAppointmentSchema`.
- `AppointmentQuerySchema`: `employee_id` and `procedure_id` accept one or more values, plus `sort` (`date-desc` by default, `date-asc`, `client-asc`, `client-desc`, `price-asc`, `price-desc`) and `scope` (`upcoming`, `past`). `upcoming` means scheduled and not started; `past` is everything else. `from` is inclusive, `to` is exclusive. Lists are sent as repeated keys.
- `ClientDetailsSchema` = client + `visits` (the five numbers). It no longer contains all appointments: a regular client has hundreds, so the page loads them from `GET /appointments` with `client_id` and `scope`.
- `ClientListItemSchema` = client without `notes` + `last_visit` (`starts_at`, `ends_at`, or null).
- `ClientAppointmentSchema` loses `comment`, because it is a comment for the team. The change for online booking can add a separate message from the client.
- `deleted_at` never leaves the API. It is part of a server-only `ClientRecordSchema` in `schemas/records.ts`, which the "matches the entities" test uses.

### 3. Creating and changing a visit

`AppointmentService` does everything in one transaction. **Locks are always taken in this order**, which avoids deadlocks with the deletion of a business or an employee:

1. The business (`FOR KEY SHARE`), and check that it is not deleted.
2. The appointment, when changing one (`FOR NO KEY UPDATE`, so that notifications may still refer to it).
3. The employees (`FOR NO KEY UPDATE`), the old and the new one, ordered by id.
4. The procedure, when it is checked (`FOR KEY SHARE`), so that a booking waits for its deletion.
5. The clients (`FOR SHARE`), the old and the new one. A change of the contacts plans reminders again, so it must not run at the same time.

Changing the status takes the same locks. Creating, changing and deleting a client uses `BusinessAccessService.enter`, as for staff and procedures, and then locks the client.

Then it checks the values, computes the snapshot, writes, and calls the notification service.

**Why lock both employees:** when two visits at the same time swap employees, each update waits for the old row of the other in the exclusion constraint. PostgreSQL would end this with a deadlock error, which is a 500. With the locks one waits, and the other gets a normal conflict.

**What is checked when changing:**

| Check                          | When                                          |
| ------------------------------ | --------------------------------------------- |
| Employee active                | Employee, procedure or start changes          |
| Procedure active and performed | Employee or procedure changes                 |
| Client not deleted             | Client or start changes                       |
| New price and duration         | Employee or procedure changes                 |

So a visit can still be moved after its procedure was deleted. The employee is part of the price check because personal prices exist in the database, although no page shows them.

Values equal to the stored ones count as unchanged, so a form may send all fields.

**Overlaps** are left to the constraint. A check before the write would only repeat it without being safe.

**New client:** `INSERT ... ON CONFLICT (business_id, phone) WHERE phone IS NOT NULL DO NOTHING`, then read by phone. Two simultaneous bookings with one new phone end with one client. A conflict of the visit rolls the client back too.

An `EMPLOYEE` may not send a `client_id` other than the stored one. They have no access to the list, and guessing ids must not reveal clients.

**Notifications:** `onBooked` after creating, `onRescheduled` when the start or client changes, `onCancelled` when cancelling.

### 4. Free times

`GET /employees/:id/busy-times` returns `appointment_id`, `starts_at` and `buffer_end_at` of visits that are not cancelled and touch the date. A pure rule `startTimes` in `rules/schedule.ts` turns them into the options of the form:

- Input: date, time zone, busy times, duration, buffer, working hours, now.
- Output: for every quarter of an hour that is free, the local time, the instant, and whether it is outside the business hours or in the past.
- Local times that do not exist on the day of the clock change are left out.

**Why not `computeAvailability`:** it answers what a client may book, and needs shifts, which nobody can create yet. Staff may book any free time. The two rules share `subtractIntervals` and the time zone helpers.

**Why the browser computes the options:** duration depends on the chosen procedure, so the server would be asked again after every change. The busy times depend only on employee and date. The server still decides when saving.

When a visit is edited, its own `appointment_id` is ignored, so its current time stays available. A start between the quarters, which online booking may create, is offered for this visit too.

A visit can reach into the next day, so the form also asks for the busy times of the days it may touch. While a business has no saved hours, no time is marked as outside them.

### 5. Clients

- `clients.name` is replaced by `first_name` and `last_name`, with the limits of a user name. `findOrCreateForUser` then copies both names instead of joining and cutting them.
- New nullable `clients.deleted_at`, a plain column as in the other tables, with a constraint `ck_clients_deleted`: a deleted client has no phone, email, notes or user. The database then guarantees that the personal data is gone.
- `remove` first refuses with `APPOINTMENTS_IN_THE_WAY` when there is a scheduled visit in the future. It has the shape that the deletion of employees uses. The client row is locked `FOR UPDATE`, so no visit can appear in between.
- Anonymizing also deletes the notifications of the client's visits, because they contain the name and the phone or email. The deletion of an account does the same.
- The stored name of an anonymized client stays `Deleted client`. The web app shows a translated text when `is_deleted` is true.
- `violatedUnique` maps `uq_clients_phone` and `uq_clients_email` to `CLIENT_PHONE_TAKEN` and `CLIENT_EMAIL_TAKEN`. The id of the other client is read after the rollback.
- When phone or email changes, `onRescheduled` is called for each upcoming visit, because a planned notification stores the contact it goes to.
- **Search**: `ILIKE` on the full name and email, with `%`, `_` and `\` escaped. If the text has at least three digits and otherwise only phone characters, its digits are searched in the phone. A business has thousands of clients at most, so no search index is added.
- **Latest visit**: a second query for the clients of the page, which uses the index on `client_id`.
- **Order**: names are sorted with the collation `uk-x-icu`. The default one compares codes and puts "Ірина" before "Анна".

### 6. Migration

One hand-reviewed migration on `clients`:

1. Add `first_name` and `last_name`. Split `name` at the first space and cut both parts to the limit. Rows that `remove` has anonymized keep the whole text as the first name.
2. Make `first_name` required and drop `name`.
3. Add `deleted_at`, set it for the anonymized rows, and add `ck_clients_deleted`.

`down` joins the names again. Deleted clients then appear in the table as `Deleted client`, as today.

### 7. Web

**Routes** (all `noindex`), below `/businesses/[business_id]` or `/biznesy/[business_id]`:

| Internal path                 | EN   | UA                                   |
| ----------------------------- | ---- | ------------------------------------ |
| `/appointments`               | same | `/vizyty`                            |
| `/clients`                    | same | `/kliienty`                          |
| `/clients/new`                | same | `/kliienty/novyi`                    |
| `/clients/[client_id]`        | same | `/kliienty/[client_id]`              |
| `/clients/[client_id]/edit`   | same | `/kliienty/[client_id]/redahuvannia` |
| `/booking-settings`           | same | `/nalashtuvannia-zapysu`             |

- **Visit dialog**: one component creates and edits a visit, as in the reference. The list, and the page of a client, open it. The calendar can reuse it later.
- **Queries**: `queries/appointment.ts` and `queries/client.ts`. Lists are infinite queries. Every change of a visit invalidates the visits, busy times and clients of the business, because the numbers and the latest visit depend on it. Search text is delayed by 300 ms.
- **Filters** are kept in the URL (`?period=week&status=SCHEDULED&sort=date-desc`), so reload and the back button work. Unknown values are ignored.
- **Periods**: a helper `periodRange(period, timezone, now)` gives `from` and `to` in the time zone of the business.
- **Forms**: selects, dates and the client field use `watch` and `setValue`, as in the profile form.
- **Procedure filter**: `TreeSelect` by category, as in the procedure picker. It and the employee filter list the records that are not deleted.
- **Settings**: a stored value that is not among the options is added as an option of its own.

**New shared components**, each with tests:

- `DataTable`: a table with sortable headers (`aria-sort`) from the `lg` breakpoint, and cards below it. Below it the sorting is a select.
- `Badge`: a small colored status.
- `Avatar`: the first letter of a name; pictures can come later.
- `Combobox`: a text field with options that the parent loads. `Select` can only filter options it already has.

New tokens `--color-success`, `--color-success-50` and `--color-success-700` in `theme.css`, because there is no green for "scheduled" yet.

## Risks / Trade-offs

- [Staff can book an employee outside their shift or on leave] → there are no shifts to check yet. Times outside the business hours are marked; the schedule change can add a mark for shifts to `startTimes`.
- [Clients are not told when staff move or cancel a visit] → the confirmation says so. A message needs a template and working delivery, which is a separate task.
- [A typed phone of an existing client books them under their stored name] → the saved visit shows the real name at once, and owners and managers get matches while typing.
- [An employee can learn the name behind a phone by booking it] → they work with this client in that visit anyway, the visit is visible to managers, and notes stay hidden.
- [Splitting old names at the first space can swap first and last name] → no endpoint could create clients so far, so only local data is affected.
- [Sorting by client or price reads all visits of a business] → they are filtered by the index on `business_id`; tens of thousands of rows sort fast enough.
- [Anonymizing a client cannot be undone] → that is its purpose; the confirmation says so.

## Migration Plan

1. Implement and archive `add-business-management`, then `add-procedure-employee-management`.
2. Run the migration, deploy the API, then the web app.
3. Rollback: deploy the previous version and revert the migration. Visits and clients stay.
