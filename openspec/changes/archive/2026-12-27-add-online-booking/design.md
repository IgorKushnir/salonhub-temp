# Design

## Context

See proposal.md for motivation and `specs/` for behavior. What exists today:

- `computeAvailability` returns the start times of one employee on a date, with lead time and horizon. Nothing calls it, and it expects shifts, which nobody can create.
- `CreateOnlineAppointmentSchema` and `ClientService.findOrCreateForUser`, unused by any controller.
- `otp_codes`, `checkOtp`, `createOtpCode` and `hashSecret`. No code is ever issued, and nothing can send SMS.
- `appointments.created_by` is required and refers to a user.
- `RateLimitGuard`: 10 requests per minute per address and endpoint.
- `Calendar` cannot mark days as unavailable. `OtpInput`, `PhoneInput` and `Stepper` are ready.
- `AfterSignIn` returns to any address of the site, including its query.

This change builds on planned changes. From `add-appointment-client-management`: `AppointmentService` with its lock order, client creation by phone, `first_name` and `last_name` of clients, `Avatar`. From `add-calendar`: `workingPeriods` and `instantToLocal`. From `add-public-marketplace`: `GET /businesses/by-slug/:slug`, the business page, `server-api.ts`, `queries/public.ts`, old slugs. From `add-procedure-employee-management`: `weekly_hours`, `is_active`, `deleted_at`. If their names change during implementation, this design follows them.

## Goals / Non-Goals

**Goals:** one rule decides which times are free, for showing and for booking; one service writes every visit; an SMS provider can be added later without changing the flow.

**Non-Goals:** choosing an SMS provider, holding a time while the client types, reading `employee_shifts`, sign-in by code.

## Decisions

### 1. Endpoints

| Method and path                                              | Access | Body or query → result                                  |
| ------------------------------------------------------------ | ------ | ------------------------------------------------------- |
| `GET /businesses/by-slug/:slug/procedures/:id/booking`       | public | → `BookingOptionsSchema`                                |
| `GET /businesses/by-slug/:slug/procedures/:id/free-times`    | public | `FreeTimesQuerySchema` → `FreeDaySchema[]`              |
| `POST /bookings`                                             | bearer | `CreateOnlineAppointmentSchema` → 201 `ClientAppointmentSchema` |
| `POST /bookings/guest/code`                                  | public | `RequestBookingCodeSchema` → 204                        |
| `POST /bookings/guest`                                       | public | `CreateGuestAppointmentSchema` → 201 `ClientAppointmentSchema` |

- The path is `/bookings` and not `/businesses/:id/appointments`, because that address belongs to staff and has other rules and answers.
- Guests get their own endpoint. One endpoint with an optional token would turn a booking with an expired token into a guest booking.
- The three `POST` endpoints use `RateLimitGuard`.
- A repeated booking also answers 201, so the web app needs no special case.

### 2. Contracts

- `BookingOptionsSchema`: `business` (`id`, `slug`, `name`, address, `phones`, `timezone`, `currency`, logo), `procedure` (`id`, `name`), `employees` (public fields plus effective `price` and `duration_min`), `booking_max_horizon_days` and `guest_booking` (whether codes can be sent).
- `FreeTimesQuerySchema`: `employee_id`, `from`, `to` as local dates, 1 to 42 days. 42 is the size of the month grid, so one month needs one request.
- `FreeDaySchema`: `date` and `starts_at[]`. Days without free times are left out.
- `CreateOnlineAppointmentSchema` loses `comment`.
- `CreateGuestAppointmentSchema` = the online fields + `first_name`, optional `last_name`, `phone`, `code`. `RequestBookingCodeSchema` = `phone`, `locale`. Both use the check for complete Ukrainian numbers that the phone form has. It also keeps out expensive foreign numbers.
- The forms use schemas picked from these.
- `AppointmentSchema.created_by` becomes nullable. `OTP_PURPOSES` gets `BOOKING`, so that a code read out for a booking cannot change the phone of an account.
- `PublicProcedureSchema` gets `is_bookable`, computed by the condition of `listBookable`.

### 3. Free times

`AvailabilityService.freeTimes(manager, { business, employee, procedure, from, to, now })` loads weekly hours, business hours, time off and visits once for the whole period and calls `computeAvailability` per date.

- `workingPeriods` gives the working time, and its result is passed as `shifts`. The rule itself stays as it is, and shifts can replace the source later in one place.
- `workingPeriods` treats a business without any saved hours as "nothing to shade". For clients that must mean "nothing free". `computeAvailability` already returns nothing then.
- `time_off` is read although there is no page for it yet, because the table exists and ignoring it later would be a hidden bug.
- Start times stay counted from the beginning of each free period (11:10, 11:25 after a visit with a pause). Fixed quarters, as in the staff form, would lose up to 14 minutes after each visit.
- `rules/calendar.ts` is not changed. If this change is implemented before `add-calendar`, it adds `workingPeriods` and `instantToLocal` as described there.

**Alternative:** generating shifts from weekly hours. It needs a job that keeps months of rows current and a rule for changed hours, and belongs to the feature for shifts.

### 4. Booking

`AppointmentService.bookOnline(input, { user } | { guest })`, in one transaction. The lock order is the one of the staff methods:

1. Guest only: use up the code, see section 5.
2. The business `FOR KEY SHARE`; it must be published and not deleted.
3. The employee `FOR NO KEY UPDATE`; active, bookable and assigned to the active, online procedure.
4. The client, found or created, then locked `FOR UPDATE`.
5. The same visit exists already → return it.
6. Fewer than 5 upcoming online visits, else `BOOKING_LIMIT_REACHED`.
7. `starts_at` is in `freeTimes` of its local date, else `TIME_NOT_AVAILABLE`.
8. Snapshot, insert, `onBooked`.

- Step 7 uses the function that filled the page, so the page and the check cannot disagree. The employee is locked, so the result stays true until the insert. The database constraint remains the last guard, and the page treats `OVERLAP_CONFLICT` like `TIME_NOT_AVAILABLE`.
- Step 5 comes before step 7, because the time of an existing visit is no longer free.
- **Client of a user**: `findOrCreateForUser`. Two first bookings at once can violate a unique index; the transaction is then repeated once, as `loginWithProvider` does.
- **Client of a guest**: the same `INSERT ... ON CONFLICT DO NOTHING` by phone as for visits made by staff.
- The answer is `ClientAppointmentSchema`, which has no client data.

**Not holding a time:** a hold for some minutes would avoid "somebody was faster", but lets anyone block a calendar without a confirmed phone and needs cleaning up. The code stays valid for another time instead.

### 5. Codes

`OtpService` with `request`, `verify` and `consume`. Login by phone can use it later.

**Request**, for one phone and purpose under `pg_advisory_xact_lock`, because there may be no row to lock yet:

1. Delete all codes that expired more than a day ago.
2. Count the codes of the last hour and read the latest. Refuse with `CODE_ALREADY_SENT` and `retry_after_seconds`.
3. Insert the hash and commit, then send. When sending fails, delete the row, so that a new try is possible at once, and answer `CODE_NOT_SENT`.

Sending happens after the commit, because a slow provider must not keep a transaction open.

**Verify** has its own transaction before the booking: lock the latest code of the phone and purpose, `checkOtp`, and count a wrong try. Inside the booking transaction the counted try would be rolled back, and guessing would be unlimited.

**Consume** is an `UPDATE ... SET consumed_at WHERE id = ? AND consumed_at IS NULL` inside the booking transaction. No row changed means `CODE_EXPIRED`. A refused booking rolls it back, so the code works again.

Only the latest code counts, so earlier ones need no change.

`checkOtp` distinguishes four reasons. The API answers `CODE_WRONG` for one and `CODE_EXPIRED` for the others, because the client must do the same thing in all three.

### 6. Sending

`SmsSender` is an injectable interface with `enabled` and `send(phone, text)`. `SMS_SENDER` selects it:

- Empty: disabled. `guest_booking` is false and both guest endpoints answer 503.
- `log`: writes phone and text to the API log. With `NODE_ENV=production` the API refuses to start.

A provider later adds one class and one value. The page and contracts stay the same.

**Why not the `notifications` table:** it stores the text of a message, so codes would be readable in the database, and it sends in the background, so the page could not report a failure.

The text comes from a small EN and UA template beside the notification templates and names the site, so that a person who did not ask for it knows where it is from.

### 7. Migration

One hand-reviewed migration:

1. `appointments.created_by` nullable, and `ck_appointments_creator`: `created_by IS NOT NULL OR source = 'ONLINE'`.
2. The check of `otp_codes.purpose` with `BOOKING`.

`down` deletes codes with the purpose `BOOKING` and sets the owner of the business as creator of guest visits, because the column becomes required again.

### 8. Web

**Route**: `/business/[slug]/book/[procedure_id]`, in Ukrainian `/biznes/[slug]/zapys/[procedure_id]`, `noindex`, rendered on every request.

- The server loads the booking options and gives 404 or redirects an old slug like the business page. Free times are loaded in the browser, because they change all the time.
- **State** is in the address (`employee`, `starts_at`, `step`). The day follows from `starts_at`; a day chosen without a time is only in memory. "Continue" adds a history entry, other choices replace it. One pure function parses the parameters.
- **Contact step**: links to sign in and register carry the whole address as `redirect`. The registration page keeps it already.
- **Guest data** stays in the memory of the page. It is never in the address or in storage, so a reload asks for it again.
- **Confirmation** replaces the form in place, and `starts_at` and `step` leave the address with `replace`. Reload and back therefore show an empty form. An own address would need a secret link, because guests have no session.
- **Free times**: `staleTime` 0, refetch on focus. A 409 invalidates them and returns to the choice of time.
- **Dates**: today comes from `instantToLocal` with the time zone of the business. The note about the time zone appears only when the browser is in another one.

**Queries**: `queries/booking.ts` with `useFreeTimesQuery`, `useBookMutation`, `useGuestCodeMutation` and `useGuestBookMutation`; the options query in `queries/public.ts`, because the server uses it.

**Shared components**, each with tests:

- `Calendar` gets optional `isDisabled(date)`, `minMonth` and `maxMonth`. Disabled days use `aria-disabled` and stay focusable, so a screen reader can explain them.
- `SlotPicker`: groups of times as one radio group.
- `ChoiceCards`: a radio group of cards with avatar, title and text, for the employees.

"Book" on the business page becomes a link when `is_bookable` is true.

The page of the booking settings no longer says that clients cannot book yet.

## Risks / Trade-offs

- [Booking by phone does not work in production until an SMS provider is connected] → decided on purpose; the page offers only accounts then. This has to be the next task.
- [Weekly hours cannot express exceptions, and time off has no page] → a holiday on a normal working day is offered to clients. Staff can block it only by recording a visit or changing the weekly hours. Managing time off should follow soon.
- [An employee without saved weekly hours is offered during all business hours] → the same rule as in the calendar, so staff see what clients see. An employee who should not be offered can be switched off for online booking.
- [The phone of an account is not confirmed, so a user can register with a phone of somebody else and be linked to their client record] → this rule exists already and gives the user no access to data today. A page with own visits must confirm the phone first.
- [Codes can be used to send unwanted messages] → limits per phone and address, Ukrainian numbers only. A daily limit for the whole site should come with the provider, when messages cost money.
- [A guest whose answer got lost sees "code expired"] → no second visit is created. With a new code the same request returns the existing visit.
- [The price can change between opening the page and booking] → the confirmation shows the stored price.
- [Reminders to guests are in English] → a guest has no saved language, and reminders are not delivered yet. It should be solved together with delivery.

## Migration Plan

1. Implement and archive the six earlier changes in their order.
2. Run the migration, deploy the API with `SMS_SENDER` empty, then the web app.
3. Rollback: deploy the previous version and revert the migration. Visits stay; guest visits get the owner as creator.
