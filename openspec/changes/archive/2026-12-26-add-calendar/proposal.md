# Proposal

## Why

The visits change gives a salon a table of visits. A table answers "what is booked", but not "who is free at three o'clock". Staff on the phone need to see the day as a grid of time and book straight into a gap.

The screen follows the MAKEUP Hub page `/profile/calendar` as the reference.

## What Changes

- **Day view**: one column per employee, or one chosen employee, with the visits of a date placed by time.
- **Week view**: seven columns from Monday for one employee.
- **What a visit shows**: time, procedure, client and status, with the pause after it. Cancelled visits are not shown.
- **Working time**: days off and hours outside the working time are shaded, based on the weekly hours of the employee and the business.
- **Navigation**: previous, next, today, a date picker, the switch between day and week, and the choice of employee. All of it is kept in the address.
- **Booking**: a click on a free time opens the visit form with employee, date and time filled in. A click on a visit opens the existing visit dialog.
- **Roles**: owners and managers see everyone, employees only themselves.

Differences from the reference, on purpose:

- The day view can show all employees next to each other. The reference shows one at a time.
- A click on a free time starts a visit. In the reference only the button does.
- A day off still shows its grid and visits, because staff may book any free time. The reference shows an empty page for such a day.
- The client and the status are visible without opening the visit.

Not in scope, each a separate task: moving visits by drag and drop, a month view, editing shifts, breaks and time off, filters by procedure or status, printing, export to other calendars, live updates over a socket.

**Depends on** `add-business-management`, `add-procedure-employee-management` and `add-appointment-client-management`, which must be implemented and archived first, in this order.

## Capabilities

### New Capabilities

- `calendar/calendar-view`: the day and week views, what they show, and who sees which visits.
- `calendar/calendar-navigation`: moving between dates, views and employees.
- `calendar/calendar-booking`: creating, opening and changing visits from the calendar.

### Modified Capabilities

None. The rules for visits, employees and working hours stay as they are.

## Impact

- **Shared**: a query contract and a query for the calendar; a rule that turns visits and hours into columns; a time zone helper; changes to the unused `Scheduler` and `CalendarToolbar` components.
- **API**: one read endpoint in the appointment module. No migration.
- **Web**: one page with a localized route, a card on the business home page, optional starting values for the visit dialog, EN and UA messages.
- **Dependencies**: none.
