# Tasks

## 1. Backend: rules, contract and API

**Description:** Count the statistics of a week or month from the visits of a business and give them to its owner and managers.

**Required changes:**

- `packages/shared/src/schemas/statistics.ts`: query and response schemas with `z.infer` types, as listed in design.md.
- `packages/shared/src/rules/statistics.ts`: `statisticsPeriod`, `percentChange` and the counted statuses.
- `apps/api/src/statistics`: module, controller, service and DTOs from `createZodDto`; `assertCanManage`; registered in the app.
- `queryKeys.statistics` and `useStatisticsQuery` in `packages/shared/queries`.

**Acceptance criteria:**

- Unit tests of the rules pass for: a week from Monday; a month of 31 days with 5 parts; February with 28 days with 4 parts; the previous month of January is December of the year before; `percentChange` of (1500, 1000) is 50, of (3, 4) is -25, of (0, 0) is 0 and of (2, 0) is `null`.
- Database tests (`statistics.http.db.test.ts`) pass for every scenario of `specs/statistics/statistics/spec.md`.
- `OWNER` and `MANAGER` get 200; `EMPLOYEE` and a stranger are refused; a foreign or deleted `employee_id` gets 404; a bad `view` or `date` gets 400.
- The query test with a stub `ApiProvider` client requests the expected address and parameters.

### Checklist

- [x] 1.1 Add the schemas and the rules with their unit tests; verify with `pnpm --filter @salonhub/shared test`
- [x] 1.2 Add the `statistics` API module with database tests; verify with `pnpm --filter @salonhub/api test:db`
- [x] 1.3 Add the query key and `useStatisticsQuery` with its test; verify with `pnpm --filter @salonhub/shared test`

## 2. Frontend: Statistics page

**Description:** Show the statistics of the chosen week or month, for all employees or one, and link to the page from the business home.

**Required changes:**

- `StatCard` and `LeaderList` in `packages/shared/src/components/<Name>/` with `<Name>.tsx`, `<Name>.test.tsx` and `index.ts`, exported from `components/index.ts`.
- `routing.pathnames` entry `/businesses/[business_id]/statistics` (UA `/biznesy/[business_id]/statystyka`) and `app/[locale]/businesses/[business_id]/statistics/page.tsx` with `setRequestLocale` and no indexing.
- `apps/web/src/components/Statistics` using `BusinessSection` with `managersOnly`, `CalendarToolbar`, `ToggleSwitch`, `LineChart`, `BarList` and the new components; `lib/statistics-address.ts`.
- "Statistics" card on `BusinessHome` for owners and managers.
- Messages in `en.json` and `ua.json`; theme tokens only.

**Acceptance criteria:**

- Component tests show a rise, a fall, zero and no percentage in `StatCard`, and rows and the empty text in `LeaderList`.
- Page tests cover every scenario of `statistics-view`, `statistics-navigation` and the home card.
- The key sets of `en.json` and `ua.json` are equal, and the new files have no hex colours or raw palette classes.
- `pnpm --filter web test`, `pnpm --filter @salonhub/shared test` and `pnpm lint` pass.
- In the running app, completing a visit raises the revenue of its week; the page has no horizontal scroll and no overlapping chart labels at 320px.

### Checklist

- [x] 2.1 Add `StatCard` and `LeaderList` with tests; verify with `pnpm --filter @salonhub/shared test`
- [x] 2.2 Add the route, messages and `lib/statistics-address.ts` with its test; verify with `pnpm --filter web test`
- [x] 2.3 Build the `Statistics` page with tests for totals, chart, lists, filter and states; verify with `pnpm --filter web test`
- [x] 2.4 Add the home card with its test; verify with `pnpm --filter web test`
- [ ] 2.5 Check the page in the running app in EN and UA at desktop and 320px width, and run `pnpm lint`

## Order

Task 1 comes first; task 2 uses its schemas and query. Both are archived together.
