# Design

## Context

See proposal.md for motivation and `specs/` for behavior. What exists today:

- Tables, entities, Zod contracts and DTOs for businesses, locations and working hours. `BusinessService` has `create` (with the `OWNER` employee), `submitForReview`, `moderate` and `search`, but no controller uses it.
- `AuthGuard`, `@CurrentUser()`, error helpers and an HTTP test helper from the user accounts change. `employee/permissions.ts` has `assertCanManage(actor)`, but nothing loads an `Actor` yet.
- `CatalogTreeSchema` and `OwnedBusinessQuerySchema` are defined and unused. There are no catalog or city endpoints.
- `businesses` is referenced with `RESTRICT` by appointments, reviews and moderation events, and with `CASCADE` by everything else. `media` has no foreign key to its owner. Moderation events cannot be deleted at all.
- `uq_businesses_slug` covers all rows. `business_locations.geo` is `NOT NULL`.
- The seed inserts missing rows one by one and never changes existing ones. It has five cities; only Kyiv has districts.
- `cities` has a slug, names and `is_active`: no region, code or coordinates.
- `Select` can filter only the options it was given.

## Goals / Non-Goals

**Goals:** one place that decides who may do what in a business, reusable by later features; public queries that stay correct for deleted businesses without each one remembering to check.

**Non-Goals:** geocoding of addresses typed by hand, automatic updates of the city list, image upload, an admin interface, restoring deleted businesses.

## Decisions

### 1. Endpoints

| Method and path                     | Access         | Body → result                                            |
| ----------------------------------- | -------------- | -------------------------------------------------------- |
| `POST /businesses`                  | bearer         | `CreateBusinessSchema` → 201 `BusinessSchema`            |
| `GET /businesses/mine`              | bearer         | `OwnedBusinessQuerySchema` → page of `BusinessSchema`    |
| `GET /businesses/:id`               | any staff      | → `OwnedBusinessDetailsSchema`                           |
| `PATCH /businesses/:id`             | owner, manager | `UpdateBusinessSchema` → `BusinessSchema`                |
| `DELETE /businesses/:id`            | owner          | → 204                                                    |
| `PUT /businesses/:id/location`      | owner, manager | `SetLocationSchema` → `LocationSchema`                   |
| `PUT /businesses/:id/working-hours` | owner, manager | `SetWorkingHoursSchema` → `WorkingHourSchema[]`          |
| `GET /catalog?locale=`              | public         | → `CatalogTreeSchema`                                    |
| `GET /cities?search=`               | public         | `CityQuerySchema` → up to 20 `CitySchema`                |
| `GET /cities/:id`                   | public         | → `CityWithDistrictsSchema`                              |
| `GET /cities/:id/addresses?search=` | bearer         | `AddressQuerySchema` → up to 5 `AddressSuggestionSchema` |

- `GET /businesses` stays free for the public search. `:id` is validated as a UUID.
- `OwnedBusinessDetailsSchema` is `BusinessSchema` plus `location` (nullable) and `working_hours`. One request serves the home page and all three forms.
- The list contains owned businesses only. Managers can open a business by id; how they find it belongs to the staff feature, which is also the first way to become a manager.
- The category picker reads the first level of the catalog tree, which is already specified in `category-listing`. A separate category endpoint would duplicate it.
- `GET /cities/:id` also returns an inactive city, so that a location saved earlier can still be shown.
- Responses are parsed with the contracts, so `deleted_at` never leaves the API.

### 2. Location: PUT instead of POST and PATCH

The form always holds the whole location, so one `PUT` with `INSERT ... ON CONFLICT (business_id) DO UPDATE` is enough. It is safe for simultaneous first saves and removes the rule "changing the city requires sending the district".

`SetLocationSchema` is a strict object with `address`, `city_id`, `geo`, and `district_id`, `place_id`, `directions_note` that are nullable and default to null. It replaces `CreateLocationSchema` and `UpdateLocationSchema`, which nothing uses. `business_id` in the body still fails validation, and the unique constraint still refuses a second row, so the existing `locations` and `location-editing` requirements hold.

The service loads the city and district first to answer `CITY_NOT_AVAILABLE` or `DISTRICT_NOT_IN_CITY` (422). An inactive city is accepted when the business already has it. The composite foreign key remains the last line of defence.

### 3. Access

`BusinessAccessService.actor(user_id, business_id)` loads the employee record of the user in a business that is not deleted, and throws 404 when there is none. It returns the `Actor` that `permissions.ts` already uses. A new `assertIsOwner` goes next to `assertCanManage`. Controllers for staff, procedures and schedules can reuse this later.

404 instead of 403 for strangers avoids revealing which businesses exist.

**Changing the type.** `type` moves into the fields that `UpdateBusinessSchema` accepts. The existing `employees` spec says that a `MASTER` business has its owner as a bookable employee, so an update to `MASTER` sets `bookable = true` on the `OWNER` record in the same transaction, with the business row locked. The way back changes nothing else, because an owner of a salon may also take clients. Refusing the change for a salon with staff was rejected: a business may shrink, and nothing else depends on the type.

### 4. Deletion

New nullable column `businesses.deleted_at`. One transaction, with the business row locked `FOR UPDATE`, which blocks new rows that reference it:

1. Check the owner role.
2. If there are no appointments, reviews or moderation events: delete media of the business and its employees (no foreign key), then the business. Cascades do the rest.
3. Otherwise:
   - Set scheduled appointments with `starts_at` in the future to `CANCELLED` and call `NotificationService.onCancelled` for each. It cancels pending reminders and tells the configured staff roles.
   - Set pending invites to `REVOKED`.
   - Set `status = 'HIDDEN'` and `deleted_at = now()`.

**Why the status changes too:** public search and favorites already require `PUBLISHED`. With `HIDDEN` they are correct without any change, and so is every later query that follows the same rule. A constraint `ck_businesses_deleted` (`deleted_at IS NULL OR status = 'HIDDEN'`) guarantees that a deleted business is never published again. `submitForReview` and `moderate` treat a deleted business as not found.

**Alternatives:** deleting the history as well was ruled out because it belongs to clients too. Marking every business as deleted, also empty ones, would keep abandoned drafts and block a clean account deletion.

`deleted_at` is a plain column like `users.deleted_at`, not TypeORM's `@DeleteDateColumn`, whose hidden filter would break loading the business name for old appointments. The column is part of a server-only `BusinessRecordSchema` in `schemas/records.ts`, which the "matches the entities" test uses.

**Accounts:** `UserService.remove` refuses only for businesses with `deleted_at IS NULL`. `hasHistory` also returns true for an owned deleted business, because `owner_id` is `RESTRICT`; the account is then anonymized. The `USER_OWNS_BUSINESS` text now says to delete the businesses first.

### 5. Slugs

- `uq_businesses_slug` becomes a partial unique index `WHERE deleted_at IS NULL` with the same name, so `violatedUnique` can map it to `SLUG_TAKEN`. The database decides, which covers simultaneous requests.
- `slugify(name)` in `packages/shared/src/utils/slug.ts` transliterates Ukrainian by the official 2010 table, keeps ASCII letters and digits, and cuts to 80 characters without a trailing hyphen. Its transliteration step is a separate function, which the city list uses too. The result is empty for names without usable characters; the user then types the address.
- The address may change in any status, as `business-editing` allows. Redirects from old addresses come with the public page.

### 6. Migration

One hand-reviewed migration:

1. Add `deleted_at` and `ck_businesses_deleted`; replace the slug constraint with the partial index.
2. Rename `hair` and `nails`, only where the name still equals the old seeded value, and set the `sort` of the three existing categories.
3. Add the nullable columns of `cities` from section 9.

The seed adds the eight new categories, without procedure groups, and the cities. On an empty database step 2 changes nothing and the seed writes the final names. Slugs `hair` and `nails` stay, because they are identifiers in URLs.

`down` restores the old names where they equal the new ones, and the old order. Deleted businesses stay `HIDDEN`; a slug that is no longer unique gets a suffix from the business id, so the old constraint can be created again.

### 7. Web

**Routes** (all `noindex`):

| Internal path                             | EN   | UA                                      |
| ----------------------------------------- | ---- | --------------------------------------- |
| `/businesses`                             | same | `/biznesy`                              |
| `/businesses/new`                         | same | `/biznesy/novyi`                        |
| `/businesses/[business_id]`               | same | `/biznesy/[business_id]`                |
| `/businesses/[business_id]/info`          | same | `/biznesy/[business_id]/dani`           |
| `/businesses/[business_id]/location`      | same | `/biznesy/[business_id]/roztashuvannia` |
| `/businesses/[business_id]/working-hours` | same | `/biznesy/[business_id]/hodyny-roboty`  |

The reference keeps the current business outside the URL. Here the id is in the URL, so links, reloads and two tabs with different businesses work. The id is used instead of the slug because the slug can change.

- **Sign-in guard**: the redirect logic in `Profile.tsx` moves to a `RequireSignIn` component used by the profile and the business pages.
- **Queries**: `queries/business.ts` (list as an infinite query, details, create, update, delete, set location, set hours) and `queries/catalog.ts` (catalog, city search, one city). Saving a section updates the cached details and invalidates the list. A deleted business is removed from the cache.
- **Forms**: `Select`, the map and the hours use `watch` and `setValue`, as in the profile form. `useFieldError` works with flat names, so phone rows and weekdays read their errors by index.
- **City field**: `Select` gets optional `onSearchChange` and `loading` props, which turn off its own filtering, and a second line of text per option for the region. The search waits 300 ms after typing. Sending all 2,442 cities to the browser was rejected: it is several hundred kilobytes for one field, and villages would make it ten times more.
- **Hours**: a pure rule `defaultWorkingWeek()` in `rules/schedule.ts` gives the suggested week. Time choices are every 30 minutes, plus the stored value when it is different.
- **Not on the pages**: `timezone` and booking settings keep their defaults until the booking settings feature.
- **Status**: shown with the existing `Stepper` for draft, in review and published; `REJECTED` and `HIDDEN` are shown as a notice.

**New shared components**, each with tests: `MapPicker`, `Autocomplete` (a text field with suggestions, unlike `Select` it accepts any text), `RadioGroup` (type and category, with an optional description per option) and `WorkingHoursInput`.

### 8. Map

- `leaflet` directly, without a React wrapper: the component needs one marker and three events. It is loaded with a dynamic import inside an effect, because it needs `window`.
- The marker is a `divIcon` styled with theme tokens. This also avoids Leaflet's image paths, which break in bundlers.
- `MapPicker` takes `value`, `onChange`, `center` and translated labels. Choosing a city moves the map to `cities.center`. Without a center the map shows the whole country.
- The tile address comes from `NEXT_PUBLIC_MAP_TILE_URL` and defaults to `https://tile.openstreetmap.org/{z}/{x}/{y}.png`. The attributions of OpenStreetMap and GeoNames are always visible on the map, as their licenses require.

### 9. City list

**Sources.** KATOTTG, published by the Ministry for Development of Communities and Territories, is the authority for which places exist, their Ukrainian names, type and place in the hierarchy. It has no coordinates or population. GeoNames (`UA.zip` and the Ukrainian alternate names) adds both. The copy of KATOTTG on `data.gov.ua` has not been updated since 2021, so the file is taken from the ministry's page. OpenStreetMap was rejected because its ODbL license can extend to a database derived from it.

**New columns**, all nullable, so admins can still add a city by hand:

- `katottg_code`: unique code of the register, the stable key for updates.
- `region`: localized text, for example `Kyiv region` / `Київська область`. One display text instead of separate region, district and community columns, because nothing filters by them.
- `center`: `geography(Point, 4326)`, like a location.
- `population`: only for ordering.

**Build step.** `apps/api/scripts/build-cities.ts` reads the downloaded files and writes `apps/api/src/database/data/cities.json`, which is committed. Setup and deployment therefore need no outside site. The script is run by hand when the register changes.

- It takes the categories `K` (Kyiv and Sevastopol), `M` (cities) and `X` (settlements).
- English names are the official transliteration of the Ukrainian ones, not GeoNames names, which mix languages and old names.
- It matches by Ukrainian name within the region, then the district, and prefers administrative centers for cities. It never guesses between several candidates.
- A center of a community is also matched by that role, and a settlement by a railway station of the same name, because GeoNames has many settlements only as such.
- Corrections live in `city-overrides.json`: 235 centers from Wikidata (CC0), found by register code, for places GeoNames does not have or puts more than 5 km away. Every place has a center now. Places without a match are printed and get an empty center.
- **Slugs**: the only city, or the only place, with a name gets the plain slug. Others get the region added, then the district, then the community. Seven pairs of settlements, and three times a city and a settlement, share even the community; a settlement then gets its three-digit number from the register code, in the slug and in the region text. The script reads its previous output and keeps every slug already given.

A trial with the edition of 2026-07-07 and plain name matching found 2,062 of 2,442 places: 434 of 463 cities and 1,628 of 1,979 settlements. 166 had no candidate and 214 had several. 210 names occur more than once, 27 of them even within one district.

**Seed.** One statement in batches instead of a query per row. It skips known register codes. For a row with the same slug and no code, such as the first five cities, it fills only the new columns and leaves the name and `is_active` alone.

**Search.** The table is small, so a scan with a normalized name is enough; no search index.

**Occupied territories.** The register includes cities there, including Crimea and Sevastopol. They are imported as active like all others; admins can hide a city with `is_active`. The list of occupied territories changes often and is a separate register, so it is not used automatically.

### 10. Address suggestions

**Provider.** Geoapify, which uses OpenStreetMap data, allows storing results and works with any map.

- Google Places was rejected: its results may only be shown on a Google map, and coordinates may not be stored permanently, while `geo` is stored and searched by distance.
- Photon, the open-source search on the same data, can be hosted by us later. Its public server is for light use only. In a trial with it, 8 of 10 addresses in cities and small towns were found to the exact house, so the data is good enough for a helper.

**Through our API, not from the browser.** The key stays secret, the user's IP address does not reach the provider, and another provider means changing one class. `AddressSearch` is an injectable interface with the Geoapify implementation behind it, so tests use a stub and never reach the network.

**Request.** `GET https://api.geoapify.com/v1/geocode/autocomplete` with the typed text followed by the Ukrainian city name and region, `lang=uk`, `format=json`, and, when the center of the city is known, a `filter` by a circle of 40 km and `bias=proximity` around it, otherwise `filter=countrycode:ua`. Compared on 25 real addresses, the circle found 20 houses and the country filter 18. The timeout is 3 seconds. The key comes from `GEOAPIFY_API_KEY`; the URL contains it and must not be logged.

**Only the chosen city.** The provider has no filter by our cities, so 20 results are requested and filtered: the city name of a result must equal ours, compared like in the city search, and the point must be within 40 km of the center when it is known. The second check separates places with the same name. Results without a street are dropped, and equal addresses are merged. A house with the typed number goes first, because the provider returns neighbouring houses unsorted.

**Result.** `{ address, geo, is_exact }`, where `address` is the street and house number. The address is always Ukrainian, because one text is stored for both languages. The provider's place id is not stored: `place_id` stays null, nothing uses it, and it would tie the data to one provider.

**Limits.** The endpoint overrides the guard's limit of 10 requests per minute with 60. The page waits 300 ms after typing and needs 3 characters; answers stay in the query cache. At about 5 to 8 requests per address, the free 3,000 a day are enough for roughly 400 saved locations a day.

**Credits.** A "Powered by Geoapify" link and the OpenStreetMap attribution are shown under the suggestions.

## Risks / Trade-offs

- [OpenStreetMap's public tile server has a usage policy and no guarantees] → fine for owners editing a location; the address is configurable, so a paid provider needs no code change before the public map ships.
- [An address typed by hand and the point can disagree] → a chosen house sets both; otherwise the page asks to check the marker.
- [Some houses are missing in OpenStreetMap, more often in small towns] → typing by hand always works.
- [Quality was tried with Photon, not with Geoapify itself, because that needs a key] → task 1.3 checks real addresses with the key before the page is built.
- [Geoapify's formal terms mention limitations of the free plan in production, while its website allows it] → ask them before launch, or use the smallest paid plan.
- [The daily limit is used up] → suggestions stop with the normal hint; saving still works.
- [About 28,000 villages are missing] → the page says so; the same script can add them later by taking one more category.
- [Some centers will be missing or wrong] → a wrong one only starts the map in the wrong place, because the owner places the point. Corrections go to the overrides file.
- [The register changes several times a year] → the script is repeatable. Places that disappear from it are not deleted, because locations may refer to them.
- [Clients are not told about visits cancelled by a deletion] → there is no client cancellation message yet. The confirmation says it, so the owner can contact them first.
- [A person can create many businesses and reserve addresses] → `POST /businesses` uses the existing rate limit guard.
- [New categories have no procedure groups] → they work as a main category; the procedures feature must fill them.

## Migration Plan

1. Set `GEOAPIFY_API_KEY` for the API; without it suggestions are off. Run the migration, then the seed. The seed is needed for the eight new categories and the cities.
2. Deploy the API, then the web app.
3. Rollback: deploy the previous version and revert the migration. New categories stay; businesses that use them keep working. New cities stay without region, code and center, so equal names look the same until the migration runs again. Deleted businesses reappear to their owners as `HIDDEN`.
