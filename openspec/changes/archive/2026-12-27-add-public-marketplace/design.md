# Design

## Context

See proposal.md for motivation and `specs/` for behavior. What exists today:

- `BusinessService.search` filters published businesses by city, district, main category and distance, newest first. No controller uses it. It returns whole `Business` rows without location, images or procedures.
- `PublicBusinessSchema`, `PublicBusinessDetailsSchema`, `PublicReviewSchema`, `ReviewQuerySchema` and `BusinessQuerySchema` are defined and unused by clients.
- `canTransitionBusinessStatus` allows `PUBLISHED` and `HIDDEN` to follow each other, but only `moderate` uses that, and nothing distinguishes who hid a business.
- The web app has a placeholder home page and `/[city]/salons`, which accepts any text as a city. The header is limited to a narrow column. No page loads data on the server yet; the only API client lives in the browser and adds the token.
- `Providers` clears the whole query cache when a visitor without a session opens a page, not only after logout.
- `media` has a storage key but nothing stores files, and there is no address to read them from. Its owner is a business, an employee or a user, not a procedure.
- `FavoriteService` can add, remove and list, but no controller uses it.
- Next.js 16 without `cacheComponents`.

This change builds on three planned changes. From `add-business-management`: `BusinessAccessService.actor`, `assertIsOwner`, `OwnedBusinessDetailsSchema`, `businesses.deleted_at`, `GET /catalog`, `GET /cities`, `CityWithDistrictsSchema`, the city search in `Select`, `/businesses/new` and the business home page. From `add-procedure-employee-management`: `procedures.name`, `deleted_at`, `is_active`, `my_role` and a catalog of two levels. From `add-admin-panel`: the approval, `submitted_at`, `latest_decision`, `missing_for_review`, `needsNewReview` and the approval block on the business home page. The map setup of `MapPicker` and `NEXT_PUBLIC_MAP_TILE_URL` also come from `add-business-management`. If their names change during implementation, this design follows them.

## Goals / Non-Goals

**Goals:** public pages whose unfiltered content is complete in the server's HTML; lists that stay up when the API is down; one search query behind the home page and all results pages; no private field in a public answer.

**Non-Goals:** a search engine beside PostgreSQL, refreshing pages at the moment data changes, image upload and processing, a moderation interface, tracking of visits.

## Decisions

### 1. Endpoints

| Method and path                         | Access | Result                                         |
| --------------------------------------- | ------ | ---------------------------------------------- |
| `GET /businesses`                       | public | `BusinessQuerySchema` → page of `BusinessCardSchema` |
| `GET /businesses/by-slug/:slug`         | public | → `PublicBusinessDetailsSchema`                |
| `GET /businesses/by-slug/:slug/reviews` | public | `ReviewQuerySchema` → page of `PublicReviewSchema` |
| `GET /cities/by-slug/:slug`             | public | → `CityWithDistrictsSchema`                    |
| `GET /cities/with-businesses`           | public | → `CityWithCountSchema[]`                      |
| `GET /cities?search=&with_businesses=true` | public | → up to 20 `CitySchema`                     |
| `GET /catalog/with-businesses?city=`    | public | → slugs of categories                          |
| `POST /businesses/:id/show`             | owner  | → `OwnedBusinessDetailsSchema`                 |
| `POST /businesses/:id/hide`             | owner  | → `OwnedBusinessDetailsSchema`                 |
| `GET /favorites/:business_id`           | bearer | → `FavoriteStateSchema` (`{ is_favorite }`)    |
| `PUT /favorites/:business_id`           | bearer | → 204                                          |
| `DELETE /favorites/:business_id`        | bearer | → 204, also when it was not saved              |

- `GET /businesses/:id` stays the private view for staff. The separate path `by-slug` keeps the public answer from ever depending on who asks.
- The favorite is `PUT`, because saving twice has no extra effect. Its state is not in the public details, which must not depend on who asks. The unused `CreateFavoriteSchema` is removed, because the business is in the path. The list of favorites gets its endpoint together with its page.
- `with-businesses` and `by-slug` are registered before the `:id` routes.
- `near` stays in the contract and the service, but no page uses it. Nested query parameters are not parsed over HTTP, so exposing it belongs to the "near me" feature.

### 2. Contracts

- `BusinessQuerySchema` gets `q` (trimmed, 2 to 100 characters) and `sort` (`popular` by default, or `new`). With `near`, distance wins.
- `BusinessCardSchema`: `id`, `slug`, `name`, `type`, `currency`, `rating_avg`, `reviews_count`, `category`, `address`, `city`, `image` and `procedures` (up to three). It is a new, narrow schema instead of `PublicBusinessSchema`, which would send phones and descriptions of every item.
- `category` and `city` have a slug and names in both languages; a city also has its region. The web app chooses the language with `localizeName`, so one answer fits both.
- `PublicBusinessDetailsSchema` adds `category`, the names of city and district, `images`, and the category, group and `images` (up to three) of each procedure. It loses `place_id`, booking settings and the creation times, which no page shows.
- `PublicImageSchema`: `id`, `kind`, `storage_key` and `variants`. `images` of the business holds logo, cover and gallery, in this order.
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
- **Text**: the text is reduced to words of letters and digits by a helper shared with the city search, so `%`, `_` and quotes have no meaning. Each word must begin a word in the search text of the business, see below. The query is `words @@ to_tsquery('simple', 'анна:* & манік:*')`, built only from these cleaned words. A text without any letter or digit finds nothing.
- **Popular**: `(rating_avg * reviews_count + 4.0 * 5) / (reviews_count + 5)`, then `reviews_count`, then `id`. This weighted average keeps one five-star review from beating hundreds with 4.9, and a business with one bad review from beating new ones. The two constants live in `rules/review.ts`.
- **New**: `published_at`, then `id`.
- **Card procedures**: those in the filtered category first, then by name.

**Search text.** Procedure names stay free text. New table `business_search`: `business_id` (primary key, `CASCADE`) and `words` (`tsvector` with a GIN index). It holds the words of the business name, of its active procedures, and of their groups and categories and the main category in both languages. The dictionary is `simple`, which changes no words and drops none.

- **One row per business**, because the words of one search may come from different tables: "анна" from the business name and "манік" from a procedure. Separate indexes on these tables could not answer that together.
- **Cleaning** is the SQL function `search_words(text)`: lower case, no apostrophes, everything except letters and digits becomes a space. The helper that splits the search text follows the same rules, and a test compares the two.
- **Kept current by triggers** on `businesses` (insert, name, main category), `procedures` (insert, delete, name, status, group, business) and the names of `procedure_groups` and `categories`. Several services and the admin panel write to these tables, and a trigger cannot be forgotten.
- **Concurrent changes**: the trigger function first locks the `business_search` row and reads the names in a later statement. If it computed the words before waiting, two procedures saved at the same time could lose one of their names. Changes of a group or category lock the rows in the order of `business_id`.
- The row exists in every status. The search still joins `businesses` and asks for `PUBLISHED`.
- No code writes to the table, and no contract contains it.

**Alternatives:** a scan of all names works for some thousands of businesses, but text searches are never cached, so each one would pay for it. Trigram indexes help with typing mistakes, not with words from several tables; they can be added to the same table later. A separate search engine would have to be run and kept in step. Fixed procedure names were rejected: the group and category already give every procedure translated words.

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
   Function `search_words`, table `business_search` with its index and triggers, filled for all existing businesses.
3. Table `business_slug_redirects` with an index on `business_id`.
4. `media`: the new checks and the exclusion constraint of section 11.

`down` drops them. It deletes the images of procedures first, because the old checks do not allow them. Old addresses then stop working, and the first publication times are lost.

### 7. Loading data on the server

**Where.** Public pages are server components. They read through TanStack Query's `fetchQuery` on a query client that exists for one request, with a second API client in `apps/web/src/lib/server-api.ts` that has no token store. The browser loads only filtered lists, more reviews, the city search and the state of the heart.

**Query definitions.** `packages/shared/src/queries/public.ts` contains the keys and functions of the public queries as `queryOptions`, without hooks or `use client`. It gets its own entry `@salonhub/shared/queries/public`, because server components cannot use the entry with hooks. The hooks for the browser use the same definitions.

**Static or per request.**

| Page                                   | Rendering                                                   |
| -------------------------------------- | ----------------------------------------------------------- |
| Home page and the four results pages   | Static, created at the first visit, `revalidate = 300`      |
| Results with `q`, `district`, `sort`, `page` | The same static page; the browser loads the filtered list |
| `/business/[slug]`                     | On every request                                            |

- The lists are the same for everyone and matter most for search engines, so they are static. The business page is not, because a hidden business must give 404 at once.
- `revalidate` of the page is used, because the axios client does not take part in the Next.js data cache. After five minutes the next visitor still gets the old page and starts the refresh.
- Nothing that needs the API is created at build time: the build must work without it, and there are about 2,400 cities, 11 categories and 2 languages. That includes `/` and `/salons`, which Next.js would otherwise create at build because the layout lists the languages. `generateStaticParams` of the layout therefore returns an empty list. The other static pages are then also created at their first visit.
- **Only pages with businesses.** All combinations would be about 58,000 pages, nearly all empty. A page of a city, or of a category in a city, therefore exists only while its unfiltered list has at least one business; otherwise the page calls `notFound()`. This needs no extra query, because the page has just loaded the list. A failed request is an error and never counts as an empty list.
- The number of pages then follows the number of businesses: one has one city and a few categories, so 1,000 businesses give a few thousand pages at most, in both languages.
- `/salons` and `/salons/[category]` exist also when empty. They are 24 pages in total, and the home page links to all categories.
- Next.js caches the "not found" answer too, with the same five minutes. The page of a city therefore appears by itself after its first business. Such an entry holds no list and is created only when somebody types the address, because nothing links to it: the city field, the city links and the categories on a city page offer only places with businesses.
- These pages must not read `searchParams`, cookies or headers on the server, because that would make them dynamic without a warning.
- **Alternative**: the API tells the web app which pages to refresh. Lists would be nearly current, but it needs a protected endpoint and couples the two apps. It can be added later without changing the pages.

**Filtered lists.** `SearchResults` gets the first page of the unfiltered list from the server. A client component inside `Suspense` reads the parameters. Without parameters it shows the list from the server; with them it loads the list with the same query definitions. The fallback of the `Suspense` boundary is the unfiltered list, so the cards are in the static HTML. It can be visible for a moment before the filtered list replaces it.

**Errors.** A 404 from the API becomes `notFound()`. Any other failure is thrown. A static page then keeps its last good version, and Next.js tries again at the next visit. Without an earlier version, and on the business page, `error.tsx` offers to try again. The home page does not catch failures per section, because a page with missing sections would replace the good one for five minutes. A filtered list that fails in the browser shows an error in place of the list.

**Query cache.** `Providers` clears the cache only when a session ends, not when a visitor arrives. Otherwise it would throw away the reviews and lists that came with the page.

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
- `searchHref({ category, city, district, q, sort, page })` in `apps/web/src/lib/search.ts` is the only place that builds these addresses, and `parseSearch` the only one that reads the parameters. Values that are not valid are ignored. An unknown district and a page after the last one give an empty list, because a static page cannot answer 404 depending on its parameters. An unknown city or category is part of the path and gives a 404, and so does a city or a category in a city without businesses, also when the address has parameters.
- The canonical address never has parameters, because the static HTML is the same for all of them.
- Addresses with `q` or `sort` get the header `X-Robots-Tag: noindex` through `headers()` with a `has` rule in `next.config.ts`. An empty list gets `noindex` in its metadata.
- `LocaleSwitcher` keeps the query parameters. It reads them inside a `Suspense` boundary, so static pages stay static.

### 9. Pages and components

New shared components, each with tests:

- `BusinessCard`: all texts and the link component come as props, as in `InfoCard`.
- `CoverImage`: image or placeholder with a letter, in a fixed ratio. Falls back when loading fails. Also used for the logo, the photos and the previews of a procedure, whose placeholder has the first letter of its name.
- `ImageViewer`: a set of images in the existing `Modal`, with previous, next and arrow keys.
- `MapView`: a map with one pin, see section 12.
- `Rating`: stars with a text for screen readers.
- `Badge`: type of business, unless the change for visits has added it already.
- `Pagination`: ordinary links, so pages can be opened in a new tab and shared.

In the web app: `SiteHeader`, `SiteFooter`, `SearchForm`, `CategoryNav`, `SearchResults`, `HomeSections`, `BusinessPage`, `FavoriteButton` and `ShareButton`. The header and footer move into the layout, and pages keep their own width.

- **Search form**: a text field and the `Select` for cities with server-side search, plus an option for all of Ukraine. The component takes the current values, so the home page and the results pages share it. It offers only cities with businesses. When none matches, it says that there are no businesses there yet, because the city itself may well exist. The location page of a business keeps searching all cities.
- **Categories on a city page**: `CategoryNav` gets the categories with businesses in that city. A chosen city without the current category leads to the page of the city without a category.
- **Not found** on results pages is a page of its own: it says that there are no businesses here yet and links to the same category in all of Ukraine, to all businesses and to adding a business.
- **Horizontal rows** on the home page scroll with CSS. Buttons to scroll are not needed.
- **Prices** use `formatMoney`, as on the procedures page. Durations use the same texts as there.
- **Directions** open `https://www.google.com/maps/dir/?api=1&destination=<lat>,<lng>`.
- **Services** on the business page are searched and filtered in the browser on the loaded list. Those after the tenth are in the HTML but hidden until "Show more", so search engines read all of them. A search or filter shows every match.
- **"Book"** is a native `disabled` button that refers to the note with `aria-describedby`. The note is visible text and not a tooltip, because a disabled button gets no focus and touch devices have no hover. The booking task replaces the button and removes the note.
- **Heart**: the state is read only with a session, under a private query key that logout clears. The mutation is optimistic and restores the earlier state on failure. A visitor goes to `/login` with the `redirect` parameter that the profile uses. The business is not saved automatically after login, because that would need an action in the address.
- **Share** uses `navigator.share`, else the clipboard. It shares the canonical address without query parameters. `AbortError` means that the client closed the menu and is ignored.
- **External links** of a business (social links) get `rel="nofollow noopener"`, because SalonHub does not check them.

### 10. Images

`mediaUrl(media)` in `packages/shared/src/utils/media.ts` joins `NEXT_PUBLIC_MEDIA_URL` and the storage key. Without the variable it returns null and the placeholder is shown. It always uses the original file: how variants are stored is decided together with the upload, and `media-previews` already defines the original as the fallback.

### 11. Images of procedures

A procedure becomes a fourth owner type of `media` (`PROCEDURE`) with the kind `GALLERY`. The page reads real rows from the start, so it needs no change when the upload task begins to store them.

**Why not an array of keys on `procedures`:** variants, order and storage would be solved twice.

**Limit of three.** `sort` of a procedure image is its place, 0 to 2:

- `ck_media_procedure_sort`: `owner_type <> 'PROCEDURE' OR sort BETWEEN 0 AND 2`.
- `media_procedure_place`: `EXCLUDE ("owner_id" WITH =, "sort" WITH =) WHERE (owner_type = 'PROCEDURE') DEFERRABLE INITIALLY IMMEDIATE`. Together they allow three rows, also under concurrency. It is an exclusion constraint, because a unique constraint cannot have a condition and a unique index cannot be deferred. Deferring lets the later upload task swap two places.
- `ck_media_owner_kind` is recreated for the new pairs of owner and kind.

`MediaService.attach` locks the procedure row, takes the first free place and ignores the sent `sort`. Without a free place it answers 409 `TOO_MANY_IMAGES`. The number 3 is `MAX_PROCEDURE_IMAGES` in `schemas/media.ts`.

**Removal.** `media` has no foreign key to its owner, so the complete removal of a procedure, and of a business with its procedures, deletes these rows in the same transaction. Both extend code of the earlier changes.

**Reading.** One query loads the images of the business and of its active procedures.

There is no endpoint to attach images yet. Tests and the local check insert rows directly.

### 12. Map

- `MapView` shares the Leaflet setup, tile address and marker with `MapPicker`, but has no editing. A picture of a map from a provider would need a key and a paid plan from the start.
- Leaflet is loaded with a dynamic import when the map comes near the visible area. It is not in the JavaScript that loads with the page, and clients who never scroll there send nothing to the map provider.
- Zooming with the wheel is off, so the map does not catch the scrolling of the page. On touch devices one finger scrolls the page. Buttons zoom.
- The attribution is always visible: the one of OpenStreetMap, or `NEXT_PUBLIC_MAP_ATTRIBUTION` when the provider asks for another.
- Local development uses the public OpenStreetMap server. It is not meant for a site with many visitors, so a provider must be set before launch. That is configuration, not code.

## Risks / Trade-offs

- [Phones, web address, location and procedures of an approved business change without a new approval] → an admin can hide a business and the owner cannot undo it. The admin panel has no button for that yet, so until then it needs a developer.
- [A business that waits for a new approval gives 404, also to visitors from search engines] → the owner is warned before saving, and the address works again after the approval.
- [Lists can be out of date for five minutes, and longer on pages that are rarely visited] → the business page is always current, so a hidden business opens as 404. If it is a problem, the API can trigger the refresh.
- [Filtered lists and pages from the second one are not in the server's HTML] → search engines index the first page of each city and category. Businesses further down are harder to find until the sitemap, a separate task.
- [Typed addresses of invented or empty cities are cached as "not found"] → they are small and nothing links to them; a limit in front of the web app also covers this.
- [The page of a city disappears when its last business is hidden] → that is intended. It comes back with the next business; search engines need some time to notice.
- [A later change can make a static page dynamic unnoticed] → a check of the build output or response headers is part of the tasks.
- [All page requests reach the API from the address of the web server] → the existing rate limit per address must not be put on the public endpoints. A limit belongs in front of the web app.
- [Renaming a category updates the search text of all its businesses in one transaction] → only admins do it, and rarely.
- [Words are matched by their beginning only, without typing mistakes and word forms] → groups and categories add common words in both languages. Trigram indexes or a Ukrainian dictionary can be added to the same table.
- [Businesses name the same service differently] → the group and category connect them. Suggesting common names in the procedure form is a possible later change.
- [Placeholders instead of photos look plain] → the layout is ready for photos, and image upload is the most useful next change.
- [A disabled "Book" button on every service can disappoint clients] → the note explains it and the phones are visible. It is replaced by the booking task.
- [The map provider sees the address of visitors who scroll to the map] → it loads only then; the privacy page, a separate task, must name the provider.
- [Few businesses at the start] → sections without content are left out, and the empty results page invites owners.
- [Phones are readable by robots] → the owner decides which phones to enter, and the form belongs to the business, not the person.

## Migration Plan

1. Implement and archive `add-business-management`, `add-procedure-employee-management` and `add-admin-panel` first.
2. Choose a map provider for public traffic and set `NEXT_PUBLIC_MAP_TILE_URL` and, if needed, `NEXT_PUBLIC_MAP_ATTRIBUTION`.
3. Run the migration, then deploy the API, then the web app.
4. Rollback: deploy the previous version and revert the migration. Published businesses keep their status, which the old version knows.
