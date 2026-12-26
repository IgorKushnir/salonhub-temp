# Design

## Context

See proposal.md for motivation and `specs/` for behavior. What exists today:

- `Scheduler` and `CalendarToolbar` in the shared components, with tests. No page uses them. `Scheduler` draws columns with visits side by side when they overlap, but it hides the visits of a closed column and ignores clicks on it, has one color, no shading, no current time, and labels every row.
- `Calendar` (month grid) and `useDropdown`, which `DateInput` combines into a date picker.
- `localTimeToInstant` turns a local time into an instant. There is no helper for the other direction.
- `utils/date.ts` has `addDays`, `startOfWeek` and `weekDays` on `YYYY-MM-DD` strings. `todayISO` uses the time zone of the browser.
- The index `(business_id, starts_at)` on appointments. A procedure and its pause can take at most 1440 minutes each.

This change builds on three planned changes:

- `add-business-management`: `BusinessAccessService.actor`, `OwnedBusinessDetailsSchema` with `working_hours`, `RequireSignIn`, the business home page.
- `add-procedure-employee-management`: `GET /employees` with `weekly_hours`, `procedure_ids`, `is_active` and `user_id`; `my_role`.
- `add-appointment-client-management`: `AppointmentService`, `StaffAppointmentSchema`, the visit dialog, `startTimes`, `periodRange`, the success colors.

If their names change during implementation, this design follows them.

## Goals / Non-Goals

**Goals:** all time zone and layout decisions in pure functions that can be tested without a browser; no second way to create or change a visit.

**Non-Goals:** drag and drop, a month view, reading `employee_shifts` and `time_off`, push updates.

## Decisions

### 1. One new endpoint

`GET /businesses/:business_id/appointments/calendar?from=&to=&employee_id=` → `StaffAppointmentSchema[]`

- `CalendarQuerySchema`: `from` and `to` are local dates, both inclusive like in `GenerateShiftsSchema`, 1 to 7 days; `employee_id` is optional. The API turns dates into instants with the time zone of the business.
- It must be registered before `GET /appointments/:id`.
- For an `EMPLOYEE` the existing condition on `employee_id` is added in the same place as for the list.

**Why not `GET /appointments`:** it returns pages of at most 50, filters by start only, so a visit that began before midnight is missing, and includes cancelled visits. Loading pages in a loop could also skip a visit that is moved in between.

**Query:** `status <> 'CANCELLED' AND starts_at < :end AND buffer_end_at > :start AND starts_at > :start - 48 hours`. The last condition changes nothing in the result, because a visit with its pause takes at most 48 hours. It lets the index on `(business_id, starts_at)` limit the rows, instead of reading the whole history.

**No limit on the number of rows:** seven dates of one salon are some hundreds of visits at most.

**No hours in the response:** the page already loads the employees with their weekly hours and the business with its working hours. Sending them again would give two sources for the same thing.

### 2. Working time comes from weekly hours, not from shifts

Shifts and time off have tables but no way to create them, so every column would be empty. The weekly hours are what staff can really enter today.

The rule sits behind one function, `workingPeriods(date, weekly_hours, working_hours)`. When shifts and time off get their feature, only this function and its inputs change.

An employee without any row in `weekly_hours` counts as "no hours saved", not as "always off", because the two look the same in the data.

### 3. Rules in shared

New `rules/calendar.ts`, pure functions without React:

- `workingPeriods`: the periods of an employee on a date, as described in the `calendar-view` spec.
- `placeVisits(visits, dates, timezone)`: splits each visit by local date into parts with start and end in minutes, and the pause as a separate part. The start is the local time, the end is start plus real duration, cut at 24:00. This keeps the height right when clocks change. A part on a following day starts at 00:00.
- `visibleHours(periods, parts)`: the range of full hours, at least one hour and at most 0 to 24. Without any period, 09:00–19:00 takes the place of the working time: the visits alone could leave a grid of one hour, with nothing to click.

`utils/timezone.ts` gets `instantToLocal(instant, timezone)` → `{ date, time }`. Today and the current time of the business come from it, never from `todayISO()`.

### 4. Changes to shared components

`Scheduler` (safe to change, because nothing uses it):

- `closed` only shades the column and shows the label. Visits stay visible and clicks work. Its two tests about closed columns change accordingly.
- `disabled` on a column turns clicks off, for inactive and deleted employees.
- `shaded` on a column: periods to shade.
- `labelMinutes`: distance between time labels, separate from the row size. The calendar uses rows of 15 minutes and labels every 30.
- Events get `tone` (`primary`, `success`, `muted`), `timeLabel`, `pauseEnd` and `ariaLabel`. Colors come from tokens.
- `now`: column key and time of the current time line.
- The grid scrolls in both directions inside its own box, with sticky headings and times. Sticky headings do not work with the page scroll, because the box already scrolls sideways.
- On the first render it scrolls to the current time, or else to the start of the working time.

Clicks on empty places stay mouse and touch only. A focusable element for every quarter of an hour would mean hundreds of tab stops, so the keyboard uses the create button.

`CalendarToolbar` gets an optional `datePicker` (value, `onChange`, `Calendar` labels). With it the title is a button that opens `Calendar` in a dropdown, as in the mobile version of the reference.

### 5. Page

Route `/businesses/[business_id]/calendar`, in Ukrainian `/biznesy/[business_id]/kalendar`, `noindex`.

- **Address**: `?view=week&date=2026-12-31&employee_id=…`. Defaults are left out. One pure function parses it with the employees and the role, so wrong values are handled in one place. Each navigation adds a history entry; replacing a wrong value does not.
- **Query**: `useCalendarQuery` in `queries/appointment.ts`. Its key starts with the key of the visits of the business, so every change of a visit already invalidates it. `refetchInterval` is 5 minutes, which TanStack Query pauses in the background, and `refetchOnWindowFocus` stays on.
- Previous data is not kept as a placeholder when the period changes, because the visits of one week would appear in another. Data of the same period stays during a refresh.
- **Columns of the day view**: from the employees list, plus names found in the visits. The list has no deleted employees, but the visits carry their names.
- **Own column of an `EMPLOYEE`**: the record whose `user_id` is the signed-in user.
- **Titles**: `Intl.DateTimeFormat` with `htmlLang`, as in `Calendar`.
- **Empty state**: links to procedures and employees when nobody performs anything.

### 6. Visit dialog with starting values

The dialog gets an optional `initial` (`employee_id`, `date`, `time`). `time` is a wish, not a value: the form keeps it until `startTimes` has options for the chosen procedure. Then it selects the matching option, or shows the message. The wish is dropped when the user chooses a time.

**Why not set the time at once:** the form cannot know whether 15:00 is free before it knows the duration. A selected time that later turns out to be taken would only fail when saving.

The clicked quarter always matches an option, because `startTimes` uses the same steps of 15 minutes.

After a change the calendar stays on its period. The message after saving is the one of the visits page and does not name the date.

## Risks / Trade-offs

- [Changing the weekly hours also changes the shading of past weeks] → shading is a hint and visits do not move. Real shifts per date will fix it.
- [Shaded time can be booked by a click] → the visits change allows this on purpose, and the form marks times outside business hours. It does not mark the hours of the employee; the calendar does.
- [Requests every 5 minutes from each open calendar] → one indexed query for a visible page only. A colleague's change can stay unseen for up to 5 minutes; the database still refuses a double booking, and the form loads the free times itself. A socket is worth it only when that is too slow.
- [Many employees do not fit on the screen] → columns have a minimum width and the grid scrolls sideways with the times always visible.
- [Seven columns on a phone are narrow] → the day view is the default, and the grid scrolls.
- [Three changes must come first] → the calendar only reads what they add. The only changed parts are the visit dialog and the business home page.

## Migration Plan

1. Implement and archive the three earlier changes in their order.
2. Deploy the API, then the web app. There is no migration.
3. Rollback: deploy the previous version. Nothing is stored by this change.
