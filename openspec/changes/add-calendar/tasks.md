# Tasks

Order: 1 → 2 → 3. The changes `add-business-management`, `add-procedure-employee-management` and `add-appointment-client-management` must be implemented first.

## 1. Backend

- [ ] 1.1 Shared and backend: visits of a period
  - **Description:** The endpoint that returns all visits of up to seven dates for the calendar. See design section 1.
  - **Required changes:**
    - `schemas/appointment.ts`: `CalendarQuerySchema`. DTO in the appointment module.
    - `AppointmentService` and controller: `GET /businesses/:business_id/appointments/calendar`, registered before `GET /appointments/:id`.
  - **Acceptance criteria:**
    - `*.db.test.ts` HTTP tests cover each API scenario of the `calendar-view` spec ("Visits of a period" and "Access to the calendar").
    - A table test checks the endpoint for the owner, a manager, an employee, an inactive manager (404), a stranger (404) and a request without a token (401).
    - A visit of 24 hours with a pause of 24 hours is returned for every date it touches.
    - Periods that contain a clock change in `Europe/Kyiv` return visits at 00:00 and 23:45 of the first and last date.
    - The response contains no visit of another business and matches `StaffAppointmentSchema`.
    - `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm --filter @salonhub/api test:db` pass.

## 2. Frontend

- [ ] 2.1 Shared and frontend: calendar page
  - **Description:** The rules, components and page for the day and week views, and booking from the grid, laid out like the reference with SalonHub tokens. See design sections 2 to 6.
  - **Required changes:**
    - `rules/calendar.ts`: `workingPeriods`, `placeVisits`, `visibleHours`. `utils/timezone.ts`: `instantToLocal`.
    - `Scheduler`: closed columns with visits, `disabled`, `shaded`, `labelMinutes`, tones, pause, current time, scrolling with sticky headings and times. `CalendarToolbar`: `datePicker`. Update their tests.
    - `queries/appointment.ts`: `useCalendarQuery`, with its key in `queryKeys`.
    - Page `/calendar` below `/businesses/[business_id]` with its localized path and `noindex`; card on the business home page.
    - Visit dialog: optional starting values and the message for a time that does not fit.
    - All texts in `en.json` and `ua.json`.
  - **Acceptance criteria:**
    - Component and query tests cover each web scenario of the `calendar-view`, `calendar-navigation` and `calendar-booking` specs.
    - `workingPeriods` tests cover: a shorter day than the business, longer hours than the business, a day off, a closed business, no weekly hours, and no hours at all.
    - `placeVisits` tests cover: a visit across midnight, a pause across midnight, a visit of 48 hours with its pause, and both clock changes in `Europe/Kyiv`.
    - Page tests run with the browser time zone `America/New_York` and the business in `Europe/Kyiv`, also at an hour when the two have different dates.
    - A test with fake timers checks that the visits are requested again after 5 minutes, not earlier, and that an open form keeps its values.
    - The existing tests of the visit dialog without starting values pass unchanged.
    - Every visit on the grid is a button whose accessible name has time, procedure, client and status.
    - A routing test checks the EN and UA address of the page.
    - The message key test passes; there are no hard-coded texts or colors; `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` pass.

## 3. Integration check

- [ ] 3.1 Check the whole flow in a browser
  - **Description:** Confirm that API and web work together on the local database.
  - **Required changes:** none, except fixes for problems found.
  - **Acceptance criteria:**
    - In both languages: click a gap in the day view, create a visit, see it in the gap; open it, move it to another day, find it there in the week view; complete one visit and cancel another. No step needs a reload.
    - Click a gap that is too short for the chosen procedure: the form says so and offers other times.
    - A visit created in a second browser session appears in the first one within five minutes.
    - Give an employee a day off in the weekly hours: the column is shaded, and a visit can still be recorded on it.
    - Signed in as an `EMPLOYEE`: only the own column is shown, also with a link that names a colleague.
    - Reload, back button and a copied link show the same view, date and employee.
    - At 375 px width the page does not scroll sideways, and headings and times stay visible while the grid scrolls.

## Workflow follow-up

- Archive the three earlier changes before this one, in their order.
- After archiving, add links to the calendar specs in the Purpose sections of `appointment/appointments`, `appointment/appointment-listing`, `shift-template/shift-templates`, `working-hour/working-hours` and `business/business-home`. Deltas do not change that text.
