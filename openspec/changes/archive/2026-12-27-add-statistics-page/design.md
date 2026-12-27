# Design

## Context

See proposal.md for motivation. The reference is `hub.makeup.com.ua/profile/statistics` (viewed 2026-12-27): period row with week/month switch, two totals with percent change, a line chart with an income/visits switch (month points on the 1st, 8th, 15th, 22nd and 29th), popular services as bars and top masters with revenue.

Current state:

- `appointments` hold a snapshot of `price` and `currency`, a `status` and `starts_at`, with an index on `(business_id, starts_at)`. Only `UAH` is supported.
- `LineChart`, `BarList`, `CalendarToolbar` and `ToggleSwitch` (variant `pills`) exist in `packages/shared/src/components`; `Avatar` shows initials.
- `VisitCalendar` with `lib/calendar-address.ts` is the pattern for a period in the address. `BusinessSection` has `managersOnly`, and the API has `assertCanManage`.

## Goals / Non-Goals

**Goals:**

- All numbers come from one request, aggregated in the database.
- The web app and the API share the period and comparison rules.

**Non-Goals:**

- No stored or precomputed statistics, no new tables, no migration.
- No chart library.

## Decisions

**Server-side aggregation in a new `statistics` module.** `GET /businesses/:business_id/statistics?view=week|month&date=YYYY-MM-DD&employee_id=`. The existing appointment list is paginated (and the calendar is for short ranges), so summing in the browser would need many requests and would move visit data the page does not show. `date` is required: the client already computes today in the business time zone.

Response (contract in `schemas/statistics.ts`):

- `from`, `to`: first and last local date of the period, both included.
- `currency`: currency of the business.
- `revenue`, `visits`, `previous_revenue`, `previous_visits`.
- `points`: `{ date, revenue, visits }`, where `date` is the first day of the part.
- `procedures`: `{ id, name, visits }`, at most 5.
- `employees`: `{ id, first_name, last_name, revenue, visits }`, at most 5.

Revenue fields are non-negative safe integers, not `MoneySchema`, whose limit is for one price and which a month of visits could pass. PostgreSQL returns `sum` and `count` as strings, so the service converts them.

**Pure rules in `packages/shared/src/rules/statistics.ts`.** `statisticsPeriod(view, date)` gives the dates of the period, of the previous one and of the parts, using `utils/date`. `percentChange(current, previous)` gives `Math.round((current - previous) / previous * 100)`, `0` when both are zero and `null` when only the previous is zero. The reference shows "0%" in that last case; we show nothing, because "0%" would claim no change.

**Time zones.** Rows are limited with instants from `localTimeToInstant` on the first day of the previous period and the day after the current one, so the index is used. Grouping by day uses `(starts_at AT TIME ZONE business.timezone)::date`.

**Counted statuses** live in one constant next to the rules. Revenue is filtered to `COMPLETED` inside the same query. No-shows are excluded from visits, as the reference note says for revenue.

**Deleted records.** Names are joined from `procedures` and `employees` without the `deleted_at` filter, because these rows are history. The `employee_id` filter is checked against live employees, as `docs/data-model.md` asks for sent ids.

**Query key** `['businesses', id, 'appointments', 'statistics', query]`, below `appointments`, so that every visit change already invalidates it. Previous data stays on screen while another period loads.

**Web.** Route `/businesses/[business_id]/statistics` (UA `/biznesy/[business_id]/statystyka`), component `apps/web/src/components/Statistics`, address helpers `lib/statistics-address.ts`. `CalendarToolbar` gives the arrows, "Today", date picker and view switch; the employee `Select` goes in its children. The existing day `Calendar` picker is reused instead of the month grid of the reference: any day selects its week or month.

**New shared components:** `StatCard` (label, value, change, note), `LeaderList` (avatar, name, detail, value) and `Panel` (a titled section). Money is formatted with `formatMoney`; the chart gets major units from `fromMinorUnits`.

## Risks / Trade-offs

- [A running month is compared with a whole past month, so early in the month the change looks like a big fall] → accepted as the simplest rule; comparing equal numbers of days can follow if owners ask.
- [Revenue stays 0 when staff never mark visits completed] → the revenue card says that only completed visits count.
- [7 date labels may overlap on a narrow phone] → short labels, and a component check at 320px; thin the labels in `LineChart` if they collide.
- [Procedures are grouped by record, so a deleted and re-created one appears twice] → accepted; they are different records.
