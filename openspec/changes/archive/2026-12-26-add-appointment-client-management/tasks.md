# Tasks

Order: 1 → 2 → 3. Tasks 2.1 and 2.2 share components and the visit dialog, so 2.1 comes first; 2.3 can be done at any time after the earlier changes. The changes `add-business-management` and `add-procedure-employee-management` must be implemented first.

## 1. Backend

- [x] 1.1 Shared and backend: client CRUD
  - **Description:** Contracts, migration and endpoints for clients: first and last name, search, latest visit, numbers of visits, deletion. See design sections 1, 2, 5 and 6.
  - **Required changes:**
    - `schemas/client.ts`: names, no `business_id` in the input, `ClientListItemSchema`. `schemas/appointment.ts`: `ClientDetailsSchema` with numbers of visits. `schemas/records.ts`: `ClientRecordSchema`.
    - `Client` entity and one reversible migration, exported from `migrations/index.ts`: names, `deleted_at`, `ck_clients_deleted`.
    - Client controller, DTOs and module. `ClientService`: list with search, details, create, update, delete; `findOrCreateForUser` with two names.
    - `NotificationService`: the client name in the payload; reminders planned again after a contact changes.
    - Error codes `CLIENT_PHONE_TAKEN`, `CLIENT_EMAIL_TAKEN`, `APPOINTMENTS_IN_THE_WAY`.
    - Test factories, and `docs/data-model.md`: names, `deleted_at`, the new check.
  - **Acceptance criteria:**
    - `*.db.test.ts` HTTP tests cover each API scenario of the `clients`, `client-listing`, `client-editing`, `client-preview` and `client-deletion` specs.
    - A table test checks every client endpoint for the owner, a manager, an employee (403), an inactive manager and a stranger (404), and a request without a token (401).
    - After deleting a client with a past visit, the appointment row is unchanged, and phone, email, notes and `user_id` of the client are null.
    - Setting a phone on a deleted client with plain SQL fails with SQLSTATE `23514`.
    - Deleting a client and booking a visit for them at the same time gives either a visit and a refused deletion, or a deleted client and a refused visit.
    - A migration test starts with the names `Ira`, `Anna Maria Koval`, a name of 120 characters and `Deleted client`, checks the result of `up`, and that `down` followed by `up` works.
    - `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm --filter @salonhub/api test:db` pass.

- [x] 1.2 Shared and backend: appointments
  - **Description:** Contracts, rules and endpoints to list, create, change and finish visits, and to read busy times. See design sections 1 to 4.
  - **Required changes:**
    - `schemas/appointment.ts`: `StaffAppointmentSchema`, `UpdateAppointmentSchema`, `BusyTimeSchema`, the new `CreateManualAppointmentSchema` and `AppointmentQuerySchema`; no `RescheduleAppointmentSchema`; no `comment` in `ClientAppointmentSchema`.
    - `rules/schedule.ts`: `startTimes`. `utils`: `periodRange`.
    - `AppointmentService`, controller, DTOs and module, with the lock order of design section 3.
    - Error codes `EMPLOYEE_NOT_AVAILABLE`, `PROCEDURE_NOT_AVAILABLE`, `PROCEDURE_NOT_PERFORMED`, `CLIENT_NOT_AVAILABLE`, `APPOINTMENT_FINISHED`, `ILLEGAL_STATUS_TRANSITION`.
  - **Acceptance criteria:**
    - `*.db.test.ts` HTTP tests cover each API scenario of the `appointments`, `appointment-listing`, `appointment-editing` and `appointment-status-changes` specs, and the API scenarios of `booking-settings`.
    - A table test checks every appointment endpoint for the owner, a manager, the performing employee, another employee, an inactive manager, a stranger and a request without a token.
    - Repeated at least 20 times each, these races never give a 500: two visits for one time, two visits swapping employees, creating a visit while the employee or the business is deleted, completing and cancelling one visit.
    - A refused visit leaves no new client in the database.
    - Moving a visit leaves exactly one set of `PENDING` reminders, for the new time; cancelling leaves none.
    - `startTimes` tests cover: the example of the spec, a buffer that reaches the next visit, a closed day, no saved working hours, a visit across midnight, both clock changes in `Europe/Kyiv`, and the visit's own time when editing.
    - `periodRange` tests cover all periods, Sunday, the last day of a month, and a browser in another time zone.
    - `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm --filter @salonhub/api test:db` pass.

## 2. Frontend

- [x] 2.1 Frontend: visits
  - **Description:** The list of visits and the dialog to create, change and finish one, laid out like the reference with SalonHub tokens. See design section 7.
  - **Required changes:**
    - `queries/appointment.ts`, and the client search in `queries/client.ts`, with keys in `queryKeys`.
    - `DataTable`, `Badge`, `Avatar` and `Combobox` in shared components, each with tests. Success colors in `theme.css`.
    - Page `/appointments` with its localized path and `noindex`; card on the business home page.
    - Visit dialog; confirmation of cancelling with `ConfirmModal`. All texts in `en.json` and `ua.json`.
  - **Acceptance criteria:**
    - Component and query tests cover each web scenario of the `appointments`, `appointment-listing`, `appointment-editing` and `appointment-status-changes` specs.
    - Tests of times and periods run with the browser time zone set to `America/New_York` and the business in `Europe/Kyiv`.
    - `Combobox` can be used with the keyboard only, and a test checks its `combobox`, `listbox` and `option` roles. `DataTable` sets `aria-sort` on the sorted column.
    - A routing test checks the EN and UA address of the page.
    - The message key test passes; there are no hard-coded texts or colors; `pnpm lint`, `pnpm typecheck` and `pnpm build` pass.

- [x] 2.2 Frontend: clients
  - **Description:** The list of clients, the page of a client with visits and note, and the pages to add and edit one. See design section 7.
  - **Required changes:**
    - The rest of `queries/client.ts`.
    - Pages `/clients`, `/clients/new`, `/clients/[client_id]` and `/clients/[client_id]/edit` with localized paths and `noindex`; card on the business home page for owners and managers.
    - Delete confirmation with `ConfirmModal`, with a message when upcoming visits are in the way. All texts in `en.json` and `ua.json`.
  - **Acceptance criteria:**
    - Component and query tests cover each web scenario of the `clients`, `client-listing`, `client-editing`, `client-preview` and `client-deletion` specs.
    - A test checks that typing five letters quickly sends one search request.
    - A deleted client is shown as "Deleted client" and "Видалений клієнт" in the list of visits.
    - A routing test checks the EN and UA address of each new page.
    - The message key test passes; there are no hard-coded texts or colors; `pnpm lint`, `pnpm typecheck` and `pnpm build` pass.

- [x] 2.3 Frontend: booking settings
  - **Description:** The page with the two limits of online booking. It uses the existing business update. See design section 7.
  - **Required changes:**
    - Page `/booking-settings` with its localized path and `noindex`; card on the business home page for owners and managers.
    - All texts in `en.json` and `ua.json`.
  - **Acceptance criteria:**
    - Component tests cover each web scenario of the `booking-settings` spec.
    - A test checks the number sent for each option, for example 3 hours as 180 and half a year as 180 days.
    - A routing test checks the EN and UA address of the page.
    - The message key test passes; `pnpm lint`, `pnpm typecheck` and `pnpm build` pass.

## 3. Integration check

- [ ] 3.1 Check the whole flow in a browser
  - **Status:** not verified. The developer archived the change with this check open on 2026-12-26.
  - **Description:** Confirm that API and web work together on the local database.
  - **Required changes:** none, except fixes for problems found.
  - **Acceptance criteria:**
    - In both languages: create a visit with a new client, find the client in the list, create a second visit from their page, move it, change its procedure, and cancel it. After each step the list, the page of the client and the free times show the new state without a reload.
    - Record a visit in the past and complete it.
    - Two browser windows choose the same time: the second one gets a message and new free times.
    - Signed in as an `EMPLOYEE`: only own visits are shown, a visit for oneself can be created, and clients and settings are not reachable.
    - Delete a client with a past visit: the visit stays with "Deleted client".
    - Change the booking settings and see them after a reload.
    - All pages and the visit dialog are usable at 375 px width without horizontal scrolling.

## Workflow follow-up

- Archive `add-business-management` and `add-procedure-employee-management` before this change, in this order.
- When syncing the specs, update the Purpose sections (story, field lists, links) of `appointment/appointments`, `appointment/appointment-status-changes`, `client/clients`, `client/client-preview` and `client/client-deletion`. Deltas do not change that text. Add links to the new specs in `business/business-home` and `business/business-editing`.
