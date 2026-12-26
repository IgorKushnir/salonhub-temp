# Tasks

Order: 1.1 → 1.2 → 1.3 → 2 → 3. Group 1 completes the contracts, database and API; group 2 the web app.

## 1. Backend

- [x] 1.1 Shared and backend: business CRUD with location, working hours and categories
  - **Description:** Contracts, migration and endpoints to create, list, read, update and delete businesses, save their location and working hours, and read the catalog. See design sections 1 to 6.
  - **Required changes:**
    - `schemas/business.ts`: `type` in `UpdateBusinessSchema`; the schema test that expects its refusal changes. `schemas/location.ts`: `SetLocationSchema` instead of the create and update schemas. `schemas/business-details.ts`: `OwnedBusinessDetailsSchema`. `schemas/records.ts`: `BusinessRecordSchema`.
    - `utils/slug.ts`: transliteration and `slugify`. `rules/schedule.ts`: `defaultWorkingWeek`.
    - `Business` entity and one reversible migration, exported from `migrations/index.ts`: `deleted_at`, its check, the partial slug index, renamed and reordered categories. `seed-data.ts`: 11 categories.
    - `BusinessAccessService`, `assertIsOwner`, and business and catalog controllers with DTOs and modules.
    - `BusinessService`: list, details, update (a change to `MASTER` makes the owner bookable), delete, location, hours; deleted businesses are not found in `submitForReview` and `moderate`. Error codes `SLUG_TAKEN`, `CATEGORY_NOT_AVAILABLE`, `CITY_NOT_AVAILABLE`, `DISTRICT_NOT_IN_CITY`.
    - `UserService.remove`: ignore deleted businesses in the refusal, count them as history.
    - Update `docs/data-model.md`: `deleted_at`, the partial index, the new check.
  - **Acceptance criteria:**
    - `*.db.test.ts` HTTP tests cover each API scenario of the changed `businesses`, `business-editing`, `business-listing`, `business-deletion`, `location-editing`, `working-hours` and `user-deletion` specs, and the scenarios of `category-listing`.
    - Two simultaneous creations with one slug give one 201 and one 409 `SLUG_TAKEN`. Two simultaneous first location saves give two 200 and one row.
    - After changing a salon to `MASTER`, its `OWNER` record has `bookable = true` and no other employee row has changed. If the update fails, neither the type nor `bookable` has changed.
    - After deleting a business without history, no row in any table refers to its id, including `media` of the business and its employees.
    - After deleting a business with a past and a future visit, the past one is unchanged, the future one is `CANCELLED` and has no `PENDING` reminder.
    - Setting a deleted business to `PUBLISHED` with plain SQL fails with SQLSTATE `23514`.
    - A migration test starts from the old three categories, one renamed by hand, and checks ids, names and order after the migration and seed; `down` works while a deleted and a live business share a slug.
    - `slugify` tests cover `Салон Краси Анна` → `salon-krasy-anna`, `Згорани` → `zghorany`, the initial and inner forms of `є`, `ї`, `й`, `ю`, `я`, a name of 200 characters, and `!!!` → empty.
    - `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm --filter @salonhub/api test:db` pass.

- [x] 1.2 Shared and backend: cities and settlements of Ukraine
  - **Description:** The full city list from KATOTTG with coordinates from GeoNames, and endpoints to search and read cities. See design section 9.
  - **Required changes:**
    - `schemas/location.ts`: `katottg_code`, `region`, `center` and `population` on cities, `CityQuerySchema`, `CityWithDistrictsSchema`.
    - `City` entity and its columns in a reversible migration.
    - `scripts/build-cities.ts` with a package script, `city-overrides.json`, and the generated `cities.json`, built from the newest edition on the ministry's page. `exceljs` as a development dependency.
    - Batched city seed. City controller with search and details.
    - `docs/data-model.md`: the new columns, where the data comes from, its edition date and license, and how to update it.
  - **Acceptance criteria:**
    - `*.db.test.ts` tests cover each scenario of the `cities` spec.
    - A test of `cities.json` checks: all codes and slugs are unique; every row passes `CreateCitySchema`; no two rows have the same name and region; every center lies inside Ukraine's bounding box.
    - The number of rows equals the number of `K`, `M` and `X` rows in the register file used.
    - All 463 cities and at least 95% of the settlements have a center. The names of the rest are listed in the task result.
    - Building twice from the same files gives an identical file, and no slug changes when a second place with an existing name is added to the input.
    - The seed finishes in under 10 seconds on an empty local database, and a second run changes no row.
    - `pnpm build` of the API includes the data file: the seed also works from the built output.

- [x] 1.3 Shared and backend: address suggestions
  - **Description:** An endpoint that suggests addresses of a city while the owner types, with Geoapify behind it. See design section 10.
  - **Required changes:**
    - `schemas/location.ts`: `AddressQuerySchema`, `AddressSuggestionSchema`.
    - `AddressSearch` interface with the Geoapify implementation, the filter by city, the timeout and `ADDRESS_SEARCH_UNAVAILABLE`.
    - `GET /cities/:id/addresses` with the auth guard and its own rate limit.
    - `GEOAPIFY_API_KEY` in `.env.example`, optional.
  - **Acceptance criteria:**
    - Tests cover each API scenario of the `address-suggestions` spec with a stubbed provider and without network access.
    - Unit tests of the filter use recorded provider answers: another city, a city with the same name in another region, a result without a street, two equal addresses, a city without a center.
    - A test asserts that the key appears neither in a response nor in the log, also when the provider fails.
    - The limit of the login and registration endpoints is still 10 per minute.
    - With a real key, these addresses are checked by hand and the result is written here: Хрещатик 22 (Київ), Героїв Крут 6 (Бровари), Городоцька 50 (Львів), Соборності 10 (Кривий Ріг), Гоголя 100 (Миргород), Шевченка 10 (Чортків), Яблунська 5 (Ворзель), Дерибасівська 10 (Одеса), Незалежності 5 (Буча). At least 7 of 9 return the exact house; otherwise the provider is reconsidered before task 2.2. Without a key this task stays open.
    - **Result (2026-12-26): 7 of 9.** Exact: Київ, Бровари, Львів, Кривий Ріг, Чортків, Ворзель, Одеса. Миргород: only neighbouring houses are offered. Буча: nothing is found. The query as first designed (`filter=countrycode:ua`) gave 6 of 9; it was changed to a circle around the city after comparing four forms on these 9 and 16 more addresses. The chosen form found 20 of 25, the first one 18 of 25, so the difference is small and about one address in five has to be typed by hand. Very short beginnings, such as `Хрещ`, may find nothing.

## 2. Frontend

- [x] 2.1 Frontend: business list, creation, home page, info, working hours and deletion
  - **Description:** Pages to create and manage businesses, laid out like the reference with SalonHub tokens. See design section 7.
  - **Required changes:**
    - `queries/business.ts` and `queries/catalog.ts` with keys in `queryKeys`.
    - `RadioGroup` and `WorkingHoursInput` in shared components, each with tests.
    - `RequireSignIn`, taken out of `Profile.tsx`.
    - Pages `/businesses`, `/businesses/new`, `/businesses/[business_id]`, `/info` and `/working-hours` with localized paths and `noindex`; header link.
    - Delete confirmation with `ConfirmModal`; new `USER_OWNS_BUSINESS` text. All texts in `en.json` and `ua.json`.
  - **Acceptance criteria:**
    - Component and query tests cover each web scenario of the `business-home`, `business-deletion`, `businesses`, `business-editing`, `business-listing`, `working-hours` and `user-deletion` specs.
    - Existing profile tests pass without changes to their expectations, except the `USER_OWNS_BUSINESS` text.
    - A routing test checks the EN and UA address of each new page.
    - The message key test passes; there are no hard-coded texts or colors; `pnpm lint`, `pnpm typecheck` and `pnpm build` pass.

- [x] 2.2 Frontend: location page with a map and address suggestions
  - **Description:** The page to choose a city and district, enter the address with the help of suggestions and place a point on an OpenStreetMap map. See design sections 8 and 10.
  - **Required changes:**
    - Add `leaflet` and its types to `packages/shared`; `MapPicker` component with tests.
    - `Autocomplete` component with tests: free text, arrow keys, Enter, Escape, labels for screen readers. The address query and its key.
    - Server-side search, a loading state and a second text line per option in `Select`, with tests; its existing behavior stays.
    - Page `/businesses/[business_id]/location` with its localized path; texts in both languages.
    - `NEXT_PUBLIC_MAP_TILE_URL` in `.env.example`.
  - **Acceptance criteria:**
    - Tests cover each web scenario of the `location-editing` and `address-suggestions` specs. Leaflet may be replaced by a stub in page tests, but `MapPicker` tests use the real library.
    - The page renders on the server without a `window` error: `pnpm build` passes and the page opens directly by its address.
    - The OpenStreetMap and GeoNames attributions are visible on the map.
    - Links to Geoapify and OpenStreetMap are visible where suggestions are shown.
    - In the city and in the address field, typing five letters quickly sends one search request, and an answer to an older search never replaces a newer one.
    - `leaflet` is not in the JavaScript loaded by the home page.

## 3. Integration check

- [x] 3.1 Check the whole flow in a browser
  - **Description:** Confirm that API and web work together on the local database.
  - **Required changes:** none, except fixes for problems found.
  - **Acceptance criteria:**
    - In both languages: create two businesses, fill in info, location and working hours of one, reload each page and see the saved values, switch to the other, delete both.
    - Brovary can be found by its Ukrainian and Latin name and saved as the city.
    - Choosing a suggested house places the marker on it. Without `GEOAPIFY_API_KEY` a location can still be saved by hand.
    - The marker stays at the chosen place after a reload, and can be placed with the keyboard only.
    - All pages are usable at 375 px width without horizontal scrolling.
    - After deleting both businesses the account can be deleted.

## Workflow follow-up

- When syncing the specs, update the Purpose sections (story, field lists, links) of `business/businesses`, `business/business-editing`, `business/business-listing`, `location/location-editing`, `working-hour/working-hours`, `category/categories`, `city/cities` and `user/user-deletion`. `business-editing` lists `type` as not editable and must move it to the editable fields. `user-deletion` says that closing a business is not available yet. Deltas do not change that text.
