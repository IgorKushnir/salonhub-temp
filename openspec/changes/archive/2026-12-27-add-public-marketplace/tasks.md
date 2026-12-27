# Tasks

Order: 1.1 → 2.1 → 2.2 → 3. Task 2.3 needs only 1.1. The changes `add-business-management`, `add-procedure-employee-management` and `add-admin-panel` must be implemented first.

## 1. Backend

- [x] 1.1 Shared and backend: hiding and showing, public search, business details, procedure images, favorites, reviews, cities and categories
  - **Description:** Contracts, migration and endpoints for hiding and showing a business and for everything the public pages read and save. See design sections 1 to 6 and 11.
  - **Required changes:**
    - `schemas/location.ts`, `schemas/business-details.ts`, `schemas/review.ts`: the contracts of design section 2, including `BusinessCardSchema`, `PublicImageSchema` and `CityWithCountSchema`. `schemas/procedure.ts`: `images` of a public procedure. `schemas/favorite.ts`: `FavoriteStateSchema` instead of `CreateFavoriteSchema`.
    - `schemas/media.ts`: owner type `PROCEDURE` for `GALLERY`, `MAX_PROCEDURE_IMAGES`.
    - `rules/business.ts`: `HIDDEN → PENDING_REVIEW`. `rules/review.ts`: constants of the order "popular". A helper that splits a search text into words, shared with the city search.
    - Entity `BusinessSlugRedirect`, `published_at` and `has_unapproved_changes` on `Business`, the table `business_search` with `search_words`, its index and triggers (design section 4), the rules of `media` from design section 11, and one reversible migration, exported from `migrations/index.ts`.
    - `BusinessService`: show, hide, mark changes of a hidden business, `published_at` at the first approval, search with text, category match and sorting, details by slug, old slugs on update; `moderate` refuses `UNHIDE` for a business hidden by its owner.
    - `ReviewService`: public list. City service: by slug, with businesses, and the search limited to cities with businesses. Catalog: categories with businesses in a city, by the same category match as the search.
    - `MediaService`: attach to a procedure with the limit. Complete removal of a procedure or business also removes the images of procedures.
    - Public, owner and favorite endpoints of design section 1 with DTOs. Error codes `HIDDEN_BY_ADMIN` and `TOO_MANY_IMAGES`.
    - `docs/data-model.md`: `published_at`, `has_unapproved_changes`, the table of old slugs, `business_search` and its triggers, who may leave `HIDDEN`, images of procedures and their constraints.
  - **Acceptance criteria:**
    - `*.db.test.ts` HTTP tests cover each API scenario of the `business-publication`, `business-status`, `business-listing`, `business-preview`, `media-uploads`, `favorites`, `cities`, `category-listing` and `reviews` specs of this change.
    - A test compares the keys of a listed business, the public details and a public review with a fixed list. None contains `owner_id`, `status`, `user_id`, `moderation_reason` or `deleted_at`, and no employee has a phone or email.
    - A table test checks show and hide for the owner, a manager, an employee, a stranger and a request without a token (401).
    - An owner's show and an admin's hide sent at the same time never end with a public business whose latest moderation event is `HIDE`.
    - For a set of businesses in several cities and categories, a city or category is listed as having businesses exactly when the search for it returns at least one.
    - Listing 24 businesses runs the same number of SQL queries as listing one.
    - The details of a business with 20 procedures with three images each run the same number of SQL queries as those with one procedure without images.
    - With plain SQL, a procedure image with `sort` 3 fails with SQLSTATE `23514`, a second one in the same place with `23P01`, and swapping two places in one transaction with deferred constraints succeeds.
    - Paging through 30 businesses with equal ratings returns each exactly once.
    - After each kind of change listed for the triggers in design section 4, made with plain SQL, `business_search` equals a row computed from scratch.
    - Two procedures added to one business in two transactions at the same time are both found afterwards.
    - `search_words` and the helper for the search text give the same words for a shared list with Ukrainian and Latin capitals, all kinds of apostrophes, hyphens, digits and emoji.
    - With sequential scans switched off, `EXPLAIN` of a text search shows the GIN index. With 20,000 generated businesses of ten procedures each, a text search takes less than 200 ms on a local database; the measured time is in the task result.
    - The search texts `%`, `_`, `'` and `\` return neither an error nor all businesses.
    - No sequence of hide, change of the name and show makes a name public that no admin has approved.
    - A migration test checks that existing businesses are found by text, and `published_at` of existing published, hidden, waiting and draft rows, with and without an `APPROVE` event, and that `down` followed by `up` works, also with images of a procedure.
    - `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm --filter @salonhub/api test:db` pass.
  - **Result:** Text search with 20,000 businesses of ten procedures each, on a local database: "speed a1" 19 ms, "serv ab12" 8 ms, and "speed", which finds all of them, 119 ms.

## 2. Frontend

- [x] 2.1 Frontend: header, footer, home page and results pages
  - **Description:** The home page and the four results pages, laid out like the reference with SalonHub tokens. See design sections 7 to 10.
  - **Required changes:**
    - `queries/public.ts` with its own package entry, keys in `queryKeys`, and `apps/web/src/lib/server-api.ts`. `Providers` clears the cache only when a session ends.
    - `BusinessCard`, `CoverImage`, `Rating`, `Badge` and `Pagination` in shared components, each with tests. `utils/media.ts`, and `NEXT_PUBLIC_MEDIA_URL` in `.env.example`.
    - `SiteHeader` and `SiteFooter` in the layout; `LocaleSwitcher` keeps the query parameters.
    - `SearchForm`, `CategoryNav`, `SearchResults`, `lib/search.ts`, the home page, and the results pages with localized paths, `not-found.tsx` and `error.tsx`.
    - Home and results pages are static with `revalidate = 300` and created at the first visit; filtered lists load in the browser. Pages of a city exist only with at least one business. The city field and the categories of a city offer only places with businesses. See design section 7.
    - Titles, descriptions, canonical addresses, and `noindex` rules, including the header in `next.config.ts`. All texts in `en.json` and `ua.json`; the placeholder texts of the old home page are removed.
  - **Acceptance criteria:**
    - Component and query tests cover each scenario of the `home-page` and `search-results` specs.
    - Table tests of `searchHref` and `parseSearch` cover every combination of city and category in both languages, and invalid values.
    - The HTML answer of the home page and a results page, read without running scripts, contains the names of the businesses.
    - `pnpm build` passes while the API is not running, and no page with missing sections or an error is served afterwards when the API is up.
    - With `next start`, the second request to the home page and to each of the four results pages is answered from the cache (`x-nextjs-cache: HIT`), also with `?q=` in the address, and sends no request to the API from the server.
    - With the API stopped after a first visit, these pages still answer 200 with their businesses, also after five minutes.
    - An address with `q` or `sort` has the header `X-Robots-Tag: noindex`; one without them does not.
    - An unknown city, an unknown category, a city without businesses and a category without businesses in a city answer with 404. After the first business is approved there and five minutes have passed, the page appears without a restart.
    - `pnpm build` creates no page of a city. Following every link from the home page and from a city page never leads to a 404 of an empty place.
    - A failed API request never shows the "no businesses here yet" page.
    - A test checks that public data stays in the cache when a visitor opens a page, and that private data is removed after logout.
    - Existing pages (login, registration, profile, business management) work with the new header and footer, and their tests pass without changes to their expectations.
    - Texts contain no numbers of clients or claims such as "the largest", and no text is copied from the reference.
    - The message key test passes; there are no hard-coded texts or colors; `pnpm lint` and `pnpm typecheck` pass.

- [x] 2.2 Frontend: public business page
  - **Description:** The page of one business, laid out like the reference with SalonHub tokens: photos, services with images, description, team, reviews, map, contacts and hours, with the actions to share and to save. See design sections 5 and 9 to 12.
  - **Required changes:**
    - Page `/business/[slug]` with its localized path, the permanent redirect from an old slug, `not-found.tsx` and `error.tsx`.
    - An infinite query for reviews that starts with the reviews from the server.
    - `ImageViewer` and `MapView` in shared components, each with tests. `NEXT_PUBLIC_MAP_ATTRIBUTION` in `.env.example`.
    - Logo, photos and "View all photos". Up to three images or a placeholder per service.
    - Search, category filter and "Show more" for services; the disabled "Book" button with its note.
    - `queries/favorite.ts` with keys in `queryKeys`; `FavoriteButton` and `ShareButton`.
    - Map, contacts, directions link, week with the current day of the business.
    - Title, description and alternates. All texts in `en.json` and `ua.json`.
  - **Acceptance criteria:**
    - Component and query tests cover each web scenario of the `business-preview`, `favorites` and `reviews` specs.
    - An old address answers with 308 and the current address in the same language; an unknown one with 404.
    - A test with a fixed clock checks the marked day for a client in another time zone.
    - Tests with zero, one and three images per service check the number of previews and placeholders. No component changes are needed when image rows appear in the database.
    - The HTML answer of a business with 14 services, read without running scripts, contains all 14 names and no state of the heart.
    - `leaflet` is not in the JavaScript that loads with the page before the map comes near the visible area. `MapView` tests use the real library.
    - A business with only the required data shows no empty section, and no text such as "null" or "undefined".
    - A routing test checks the EN and UA address of the page.
    - The message key test passes; there are no hard-coded texts or colors; `pnpm lint`, `pnpm typecheck` and `pnpm build` pass.

- [x] 2.3 Frontend: hide and show a business
  - **Description:** The actions to hide and show in the approval block of the business home page. See design section 3.
  - **Required changes:**
    - Show and hide mutations in `queries/business.ts`, which update the cached details and the list of businesses.
    - The approval block from `add-admin-panel` also gets the actions, the reason of an admin who hid the business, a note when showing needs a new approval, and the link to the public page.
    - Hide confirmation with `ConfirmModal`. All texts in `en.json` and `ua.json`.
  - **Acceptance criteria:**
    - Component and query tests cover each web scenario of the `business-publication` spec.
    - The link to the public page is shown only for a `PUBLISHED` business.
    - The message key test passes; there are no hard-coded texts or colors; `pnpm lint`, `pnpm typecheck` and `pnpm build` pass.

## 3. Integration check

- [ ] 3.1 Check the whole flow in a browser
  - **Description:** Confirm that API and web work together on the local database.
  - **Required changes:** none, except fixes for problems found.
  - **Acceptance criteria:**
    - In both languages: complete a business, send it for approval, approve it in the admin panel, find it (after the refresh of the lists) on the home page, by city, by category and by the name of its service, and open its page from the card.
    - Hide the business: its page gives 404 at once, and it is gone from the lists after five minutes and a refresh. Show it again: its page is back at once, and the lists follow. Hide it, change its name and show it: it waits for approval.
    - Add three images to one service and one to another (with SQL and local files): the page shows them, opens them enlarged, and shows placeholders for the other services.
    - Save the business with the heart, reload and see it saved. As a visitor, choose the heart, sign in and return to the same page.
    - Share the page with and without a share menu. The map shows the pin at the saved location; with the map provider blocked, the address and directions still work.
    - Change its web address: the old address leads to the new one.
    - Hide it as an admin (with SQL: status and a `HIDE` event): the owner sees the reason and cannot show it.
    - Open the address of a city without businesses: the 404 page has working links, and the city field does not offer that city.
    - On an empty database the home page and `/en/salons` look complete and offer to add a business.
    - Stop the API: the home page and results pages visited before still open with their businesses; filtered lists and business pages show an error with a way to try again.
    - All pages are usable at 375 px width without horizontal scrolling of the page, and with the keyboard only.
    - Images that do not exist and businesses without images show the placeholder.

## Workflow follow-up

- Archive `add-business-management`, `add-procedure-employee-management` and `add-admin-panel` before this change.
- When syncing the specs, update the Purpose sections (story, field lists, links) of all modified specs. Deltas do not change that text. The most outdated ones are `business/business-status` (transitions, who may leave `HIDDEN`) and `business/business-listing` (text, sorting, card content). `media/media-uploads` needs the owner type `PROCEDURE` and the limit, and `business/business-preview` the new parts of the page.
- Add a link to `business/business-publication` in `business/business-home` and `business/business-submission`.
