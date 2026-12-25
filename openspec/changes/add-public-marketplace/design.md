# Design

## Context

See proposal.md for motivation and `specs/` for behavior. What exists today:

- `BusinessService.search` filters published businesses by city, district, main category and distance, newest first. No controller uses it. It returns whole `Business` rows without location, images or procedures.
- `PublicBusinessSchema`, `PublicBusinessDetailsSchema`, `PublicReviewSchema`, `ReviewQuerySchema` and `BusinessQuerySchema` are defined and unused by clients.
- `canTransitionBusinessStatus` allows `PUBLISHED` and `HIDDEN` to follow each other, but only `moderate` uses that, and nothing distinguishes who hid a business.
- The web app has a placeholder home page and `/[city]/salons`, which accepts any text as a city. The header is limited to a narrow column. No page loads data on the server yet; the only API client lives in the browser and adds the token.
- `Providers` clears the whole query cache when a visitor without a session opens a page, not only after logout.
- `media` has a storage key but nothing stores files, and there is no address to read them from.
- Next.js 16 without `cacheComponents`.

This change builds on three planned changes. From `add-business-management`: `BusinessAccessService.actor`, `assertIsOwner`, `OwnedBusinessDetailsSchema`, `businesses.deleted_at`, `GET /catalog`, `GET /cities`, `CityWithDistrictsSchema`, the city search in `Select`, `/businesses/new` and the business home page. From `add-procedure-employee-management`: `procedures.name`, `deleted_at`, `is_active`, `my_role` and a catalog of two levels. From `add-admin-panel`: the approval, `submitted_at`, `latest_decision`, `missing_for_review`, `needsNewReview` and the approval block on the business home page. If their names change during implementation, this design follows them.

## Goals / Non-Goals

**Goals:** public pages that are complete in the server's HTML; one search query behind the home page and all results pages; no private field in a public answer.

**Non-Goals:** a search engine beside PostgreSQL, caching of pages, image processing, a moderation interface, tracking of visits.

## Decisions

### 1. Endpoints

| Method and path                         | Access | Result                                         |
| --------------------------------------- | ------ | ---------------------------------------------- |
| `GET /businesses`                       | public | `BusinessQuerySchema` → page of `BusinessCardSchema` |
| `GET /businesses/by-slug/:slug`         | public | → `PublicBusinessDetailsSchema`                |
| `GET /businesses/by-slug/:slug/reviews` | public | `ReviewQuerySchema` → page of `PublicReviewSchema` |
| `GET /cities/by-slug/:slug`             | public | → `CityWithDistrictsSchema`                    |
| `GET /cities/with-businesses`           | public | → `CityWithCountSchema[]`                      |
| `POST /businesses/:id/show`             | owner  | → `OwnedBusinessDetailsSchema`                 |
| `POST /businesses/:id/hide`             | owner  | → `OwnedBusinessDetailsSchema`                 |

- `GET /businesses/:id` stays the private view for staff. The separate path `by-slug` keeps the public answer from ever depending on who asks.
- `with-businesses` and `by-slug` are registered before the `:id` routes.
- `near` stays in the contract and the service, but no page uses it. Nested query parameters are not parsed over HTTP, so exposing it belongs to the "near me" feature.

### 2. Contracts

- `BusinessQuerySchema` gets `q` (trimmed, 2 to 100 characters) and `sort` (`popular` by default, or `new`). With `near`, distance wins.
- `BusinessCardSchema`: `id`, `slug`, `name`, `type`, `currency`, `rating_avg`, `reviews_count`, `category`, `address`, `city`, `image` and `procedures` (up to three). It is a new, narrow schema instead of `PublicBusinessSchema`, which would send phones and descriptions of every item.
- `category` and `city` have a slug and names in both languages; a city also has its region. The web app chooses the language with `localizeName`, so one answer fits both.
- `PublicBusinessDetailsSchema` adds `category`, the names of city and district, `images`, and the category and group of each procedure. It loses `place_id`, booking settings and the creation times, which no page shows.
- `PublicReviewSchema` gets `author` and `employee` (first and last name) instead of `user` and `employee_id`. `author` is null for a deleted account, so the web app can translate "Deleted user". No user id leaves the API.
- `OwnedBusinessDetailsSchema` adds `has_unapproved_changes`. What is missing and the reason of an admin are already there as `missing_for_review` and `latest_decision`.
- Every public answer is parsed with its schema, which drops unknown fields. A contract test lists the allowed keys, so a new private column cannot slip in.

### 3. Hiding and showing

Approval belongs to `add-admin-panel`: a business becomes public for the first time only through an admin. This change adds what the owner can do afterwards.

**Transitions.** `HIDDEN → PENDING_REVIEW` is added. There is no way from `DRAFT` to `PUBLISHED`.

**Changes while hidden.** A new column `has_unapproved_changes` is set when `name`, `description` or `category_id` of a `HIDDEN` business gets another value, by the rule that `needsNewReview` uses for a public one. Without it, an owner could hide a business, rewrite it and show it again without approval. Sending it for approval right at the change was rejected, because an approval would then make public a business that its owner wants hidden. The column is cleared by `APPROVE` and `UNHIDE`, both decisions of an admin.

**Who hid it.** No new column: the business is hidden by an admin when its status is `HIDDEN` and its latest moderation event is `HIDE`. The log cannot be changed, so this is reliable. An owner's own actions are not written to it, because it records admin decisions. `moderate` refuses `UNHIDE` when the latest event is not `HIDE`. The home page reads the same from `latest_decision`.

**Show**, in one transaction with the business row locked `FOR UPDATE`, as `moderate` does:

1. Access through `BusinessAccessService.actor` and `assertIsOwner`. A deleted business is not found there.
2. Status `HIDDEN`, otherwise `ILLEGAL_STATUS_TRANSITION`.
3. Not hidden by an admin, otherwise `HIDDEN_BY_ADMIN`.
4. Nothing missing, otherwise `NOT_READY_FOR_REVIEW` with the list. The check is the one used by `submitForReview`.
5. With `has_unapproved_changes`: status `PENDING_REVIEW` and `submitted_at`. Otherwise: status `PUBLISHED`.

`published_at` is set by the first `APPROVE` and never changed, so neither hiding nor a new approval makes a business appear as new.

A published business may later lose its last active procedure. It then stays public and shows no services, as `add-procedure-employee-management` already accepts.

### 4. Search

One query selects the ids of a page and the total. Two more load the images and the first three procedures of these ids, with a window function. The number of queries does not depend on the page size.

- **Category**: main category, or `EXISTS` an active procedure in a group of the category. `EXISTS` avoids duplicates that a join would give.
- **Text**: the text is reduced to words of letters and digits by a helper shared with the city search, so `%`, `_` and quotes have no meaning. For each word, one of these must contain a word that begins with it: the business name, an active procedure name, or the names of its group and category or of the main category in either language. A text without any letter or digit finds nothing.
- **Popular**: `(rating_avg * reviews_count + 4.0 * 5) / (reviews_count + 5)`, then `reviews_count`, then `id`. This weighted average keeps one five-star review from beating hundreds with 4.9, and a business with one bad review from beating new ones. The two constants live in `rules/review.ts`.
- **New**: `published_at`, then `id`.
- **Card procedures**: those in the filtered category first, then by name.

**Why not a search engine or trigram indexes now:** there are no public businesses yet, and a scan of some thousands of rows takes milliseconds. `pg_trgm` can be added without changing the contract.

Word forms are not handled: `манікюру` does not find `манікюр`. Matching the beginning of words softens this.

The section "Popular" on the home page needs no query of its own. In this order, businesses with a rating of 4.0 or higher come before all others, so the page takes the first eight and drops those without reviews or with a lower rating.

### 5. Old web addresses

New table `business_slug_redirects`: `slug` (primary key), `business_id` (`CASCADE`), `created_at`. When a business with `published_at` changes its slug, the old one is written in the same transaction; an existing row for that slug is taken over.

Reading by slug looks for a current slug of a public business first, then for an old one. An old slug answers with the details of the business, and the page redirects permanently when the returned slug differs from the address. That needs no second kind of answer and never makes a chain of redirects.

An old slug is not reserved. Reserving would block addresses for ever after a typing mistake.

### 6. Migration

One hand-reviewed migration:

1. `businesses.published_at`, nullable. Existing rows get the time of their first `APPROVE` event; those with status `PUBLISHED` or `HIDDEN` and no such event get `created_at`. `businesses.has_unapproved_changes`, default false.
2. Partial index on `published_at` `WHERE status = 'PUBLISHED'`.
3. Table `business_slug_redirects` with an index on `business_id`.

`down` drops them. Old addresses then stop working, and the first publication times are lost.

### 7. Loading data on the server

**Where.** Public pages are server components. They read through TanStack Query's `fetchQuery` on a query client that exists for one request, with a second API client in `apps/web/src/lib/server-api.ts` that has no token store. Only two parts load data in the browser: more reviews and the city search.

**Query definitions.** `packages/shared/src/queries/public.ts` contains the keys and functions of the public queries as `queryOptions`, without hooks or `use client`. It gets its own entry `@salonhub/shared/queries/public`, because server components cannot use the entry with hooks. The hooks for the browser use the same definitions.

**Rendered on every request**, not at build time. The build must work without an API, the axios client does not take part in the Next.js data cache, and a hidden business has to disappear at once. If load requires it later, `unstable_cache` around the same functions is enough.

**Errors.** A 404 from the API becomes `notFound()`. Any other failure reaches `error.tsx`, which offers to try again. The home page instead catches failures per section and leaves the section out.

**Query cache.** `Providers` clears the cache only when a session ends, not when a visitor arrives. Otherwise it would throw away the reviews that came with the page.

### 8. Routes

| Internal path               | EN                          | UA                          |
| --------------------------- | --------------------------- | --------------------------- |
| `/`                         | same                        | same                        |
| `/salons`                   | same                        | `/salony`                   |
| `/salons/[category]`        | same                        | `/salony/[category]`        |
| `/[city]/salons`            | same                        | `/[city]/salony` (exists)   |
| `/[city]/salons/[category]` | same                        | `/[city]/salony/[category]` |
| `/business/[slug]`          | same                        | `/biznes/[slug]`            |

- The city comes first, as in the existing address. The reference puts the category first (`/categories/<category>/<city>`), but `/kyiv/salons` is already an agreed address.
- The four results pages are thin files around one `SearchResults` component.
- `searchHref({ category, city, district, q, sort, page })` in `apps/web/src/lib/search.ts` is the only place that builds these addresses, and `parseSearch` the only one that reads the parameters. Values that are not valid are ignored, except an unknown district, which is a 404.
- `localizedAlternates` accepts query parameters for the page number. A district page names the city page as canonical, so one list is not indexed under several addresses.
- `LocaleSwitcher` keeps the query parameters. It reads them inside a `Suspense` boundary, so static pages stay static.

### 9. Pages and components

New shared components, each with tests:

- `BusinessCard`: all texts and the link component come as props, as in `InfoCard`.
- `CoverImage`: image or placeholder with a letter, in a fixed ratio. Falls back when loading fails.
- `Rating`: stars with a text for screen readers.
- `Badge`: type of business, unless the change for visits has added it already.
- `Pagination`: links, so it works without scripts and can be followed by search engines.

In the web app: `SiteHeader`, `SiteFooter`, `SearchForm`, `CategoryNav`, `SearchResults`, `HomeSections` and `BusinessPage`. The header and footer move into the layout, and pages keep their own width.

- **Search form**: a text field and the `Select` for cities with server-side search, plus an option for all of Ukraine. The component takes the current values, so the home page and the results pages share it.
- **Horizontal rows** on the home page scroll with CSS. Buttons to scroll are not needed.
- **Prices** use `formatMoney`, as on the procedures page. Durations use the same texts as there.
- **Directions** open `https://www.google.com/maps/dir/?api=1&destination=<lat>,<lng>`. A map on the page was left out: the public OpenStreetMap server is not meant for a site with many visitors, and a paid provider is a decision of its own.
- **Search for services** on the business page filters the loaded list in the browser.
- **External links** of a business (social links) get `rel="nofollow noopener"`, because SalonHub does not check them.

### 10. Images

`mediaUrl(media)` in `packages/shared/src/utils/media.ts` joins `NEXT_PUBLIC_MEDIA_URL` and the storage key. Without the variable it returns null and the placeholder is shown. It always uses the original file: how variants are stored is decided together with the upload, and `media-previews` already defines the original as the fallback.

## Risks / Trade-offs

- [Phones, web address, location and procedures of an approved business change without a new approval] → an admin can hide a business and the owner cannot undo it. The admin panel has no button for that yet, so until then it needs a developer.
- [A business that waits for a new approval gives 404, also to visitors from search engines] → the owner is warned before saving, and the address works again after the approval.
- [Rendering on every request puts the load of the site on the API] → the queries are few and their number is fixed per page; caching can be added in one place.
- [All page requests reach the API from the address of the web server] → the existing rate limit per address must not be put on the public endpoints. A limit belongs in front of the web app.
- [Text search scans all published businesses] → fine for thousands; trigram indexes are the next step.
- [Placeholders instead of photos look plain] → the layout is ready for photos, and image upload is the most useful next change.
- [Few businesses at the start] → sections without content are left out, and the empty results page invites owners.
- [Phones are readable by robots] → the owner decides which phones to enter, and the form belongs to the business, not the person.

## Migration Plan

1. Implement and archive `add-business-management`, `add-procedure-employee-management` and `add-admin-panel` first.
2. Run the migration, then deploy the API, then the web app.
3. Rollback: deploy the previous version and revert the migration. Published businesses keep their status, which the old version knows.
