# Proposal

## Why

Owners and managers can see single visits, but not how the salon is doing: what it earned, whether it is busier than last week, which procedures sell and who brings the money. A statistics page, like the one in MAKEUP Hub, answers this from the visits SalonHub already keeps.

## What Changes

- New page `Statistics` for each business, reachable from a card on the business home page. Only the `OWNER` and `MANAGER` may open it.
- Period switch between week and month, previous and next, "Today" and a date picker. The month is shown first.
- Employee filter that narrows every number on the page to one employee.
- Two totals, revenue and visits, each with the change in percent against the previous week or month.
- A trend chart switched between revenue and visits: by day in a week, by 7-day parts in a month.
- Popular procedures and top employees of the period.
- The address of the page remembers the period, date, employee and chart mode.
- New read-only API endpoint that returns the statistics of one period.

What counts:

- Revenue: the prices of `COMPLETED` visits.
- Visits: `SCHEDULED` and `COMPLETED` visits. Cancelled visits and no-shows are not counted.
- A visit belongs to the day on which it starts, in the time zone of the business.

**Out of scope:** year and custom periods, export, expenses, salaries and commissions, statistics across several businesses, statistics for employees about themselves, and discounts (a visit does not record one yet).

## Capabilities

### New Capabilities

- `statistics/statistics`: what is counted for a period, the comparison with the previous period, the employee filter and who may read it.
- `statistics/statistics-view`: the statistics page: totals, trend chart, popular procedures and top employees.
- `statistics/statistics-navigation`: choosing the period and the employee, and the address of the page.

### Modified Capabilities

- `business/business-home`: gains a "Statistics" card for the `OWNER` and `MANAGER`.

## Impact

- API: new `statistics` module with `GET /businesses/:business_id/statistics`. No schema change and no migration.
- `packages/shared`: Zod schemas, period and comparison rules, a query and its key, new components for a stat card and a ranked list. The existing `LineChart`, `BarList`, `CalendarToolbar` and `ToggleSwitch` are reused.
- `apps/web`: new localized route, page component and home card.
- `packages/internationalization`: EN and UA messages and the route names.
