# Tasks

Order: 1.1 → 1.2 → 2.1 → 3.1. The changes `add-business-management`, `add-procedure-employee-management`, `add-admin-panel`, `add-public-marketplace`, `add-appointment-client-management` and `add-calendar` must be implemented first.

## 1. Backend

- [ ] 1.1 Shared and backend: free times and booking with an account
  - **Description:** Contracts, public endpoints for booking options and free times, and online booking by a signed-in user. See design sections 1 to 4 and 7.
  - **Required changes:**
    - `schemas/appointment.ts`: `CreateOnlineAppointmentSchema` without `comment`, `BookingOptionsSchema`, `FreeTimesQuerySchema`, `FreeDaySchema`, nullable `created_by`. `PublicProcedureSchema.is_bookable`.
    - `AvailabilityService`, `AppointmentService.bookOnline`, a booking controller, DTOs and module; `ClientService.findOrCreateForUser` with a repeated transaction.
    - The reversible migration of design section 7 with both parts, exported from `migrations/index.ts`; `OTP_PURPOSES` with `BOOKING`.
    - Error codes `TIME_NOT_AVAILABLE` and `BOOKING_LIMIT_REACHED`.
    - `docs/data-model.md`: visits without a creator and the new check.
  - **Acceptance criteria:**
    - `*.db.test.ts` HTTP tests cover each scenario of the `shift-availability` and `appointments` deltas, the scenario "Simultaneous first bookings" of `clients`, and `is_bookable` for an inactive procedure, one not offered online and one without a bookable employee.
    - For a generated week, every start that the free times contain can be booked, and a start 5 minutes later that they do not contain is refused.
    - Repeated at least 20 times each, these races never give a 500 or a double booking: two users for one time, one user with two employees, booking while the business is hidden, booking while the employee is switched off, booking while staff record a visit at the same time.
    - A contract test lists the allowed keys of both public answers.
    - Tests of the clock change in `Europe/Kyiv` cover both directions.
    - The migration test runs `up`, `down` and `up` with a guest visit in the table.
    - `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm --filter @salonhub/api test:db` pass.

- [ ] 1.2 Shared and backend: codes and guest booking
  - **Description:** Issue, send and check codes, and book with a confirmed phone. See design sections 1, 2, 5 and 6.
  - **Required changes:**
    - `CreateGuestAppointmentSchema`, `RequestBookingCodeSchema` and the schemas of the two forms.
    - `OtpService`; `SmsSender` with the disabled and the log version; `SMS_SENDER` in `.env.example`; EN and UA text of the message.
    - Guest endpoints; the guest branch of `bookOnline`; the client of a guest.
    - Error codes `CODE_WRONG`, `CODE_EXPIRED`, `CODE_ALREADY_SENT`, `CODE_NOT_SENT`, `GUEST_BOOKING_UNAVAILABLE`.
  - **Acceptance criteria:**
    - `*.db.test.ts` HTTP tests cover each API scenario of the `guest-booking`, `otp-codes` and `clients` deltas, with a sender that records messages.
    - After 5 wrong codes in 5 refused requests, the right code gives `CODE_EXPIRED`.
    - Ten requests with wrong codes sent at once count as at most 5 tries, and none books.
    - A code refused with `TIME_NOT_AVAILABLE` books another time afterwards.
    - After a guest booking, the numbers of rows in `users` and `sessions` are unchanged.
    - No column of `otp_codes` or `notifications` contains the sent code.
    - The API does not start with `NODE_ENV=production` and `SMS_SENDER=log`.
    - `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm --filter @salonhub/api test:db` pass.

## 2. Frontend

- [ ] 2.1 Frontend: booking page
  - **Description:** The page with employee, day, time, contact step, guest form and confirmation, laid out like the reference with SalonHub tokens, and the "Book" button that leads to it. See design section 8.
  - **Required changes:**
    - `queries/booking.ts`, the options query in `queries/public.ts`, and keys in `queryKeys`.
    - `Calendar` with unavailable days and month limits; new `SlotPicker` and `ChoiceCards`, each with tests.
    - The page with its localized path and `noindex`.
    - "Book" on the business page as a link, without the note that booking is coming soon; the text of the booking settings page.
    - All texts in `en.json` and `ua.json`.
  - **Acceptance criteria:**
    - Component and query tests cover each web scenario of the `online-booking`, `guest-booking` and `business-preview` deltas.
    - Tests of days and times run with the browser time zone set to `America/New_York` and the business in `Europe/Kyiv`.
    - A test checks that name, phone and code never appear in the address or in browser storage.
    - Employee, day and time can be chosen with the keyboard only, and tests check the `radiogroup` and `radio` roles.
    - A routing test checks the EN and UA address of the page.
    - The message key test passes; there are no hard-coded texts or colors; `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` pass.

## 3. Integration check

- [ ] 3.1 Check the whole flow in a browser
  - **Description:** Confirm that API and web work together on the local database with `SMS_SENDER=log`.
  - **Required changes:** none, except fixes for problems found.
  - **Acceptance criteria:**
    - In both languages: open a business, press "Book", choose employee, day and time, and book as a guest with the code from the API log. The visit is in the list of visits and in the calendar of the business, with the name and phone of the guest.
    - Start as a visitor, sign in from the contact step, return to the same time and book.
    - Two browser windows choose the same time: the second one gets a message and new free times. As a guest, the same code then books another time.
    - With `SMS_SENDER` empty, the contact step offers only signing in and registering.
    - Change the lead time in the booking settings: the first free time moves accordingly.
    - Reload and go back after booking: no second visit is created.
    - The page is usable at 375 px width without horizontal scrolling.

## Workflow follow-up

- Archive the six earlier changes before this one.
- When syncing the specs, update the Purpose sections (story, field lists, links) of `appointment/appointments`, `shift/shift-availability`, `client/clients`, `otp-code/otp-codes` (purpose `BOOKING`) and `business/business-preview`, and the sentence in `business/booking-settings` that clients cannot book online yet. Deltas do not change that text.
