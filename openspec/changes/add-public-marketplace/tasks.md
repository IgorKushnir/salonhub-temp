# Tasks

Order: 1.1 → 2.1 → 2.2 → 3. Task 2.3 needs only 1.1. The changes `add-business-management`, `add-procedure-employee-management` and `add-admin-panel` must be implemented first.

## 1. Backend

- [ ] 1.1 Shared and backend: hiding and showing, public search, business details, reviews and cities
  - **Description:** Contracts, migration and endpoints for hiding and showing a business and for everything the public pages read. See design sections 1 to 6.
  - **Required changes:**
    - `schemas/location.ts`, `schemas/business-details.ts`, `schemas/review.ts`: the contracts of design section 2, including `BusinessCardSchema` and `CityWithCountSchema`.
    - `rules/business.ts`: `HIDDEN → PENDING_REVIEW`. `rules/review.ts`: constants of the order "popular". A helper that splits a search text into words, shared with the city search.
    - Entity `BusinessSlugRedirect`, `published_at` and `has_unapproved_changes` on `Business`, and one reversible migration, exported from `migrations/index.ts`.
    - `BusinessService`: show, hide, mark changes of a hidden business, `published_at` at the first approval, search with text, category match and sorting, details by slug, old slugs on update; `moderate` refuses `UNHIDE` for a business hidden by its owner.
    - `ReviewService`: public list. City service: by slug and with businesses.
    - Public and owner endpoints of design section 1 with DTOs. Error code `HIDDEN_BY_ADMIN`.
    - `docs/data-model.md`: `published_at`, `has_unapproved_changes`, the table of old slugs, who may leave `HIDDEN`.
  - **Acceptance criteria:**
    - `*.db.test.ts` HTTP tests cover each API scenario of the `business-publication`, `business-status`, `business-listing`, `business-preview`, `cities` and `reviews` specs of this change.
    - A test compares the keys of a listed business, the public details and a public review with a fixed list. None contains `owner_id`, `status`, `user_id`, `moderation_reason` or `deleted_at`, and no employee has a phone or email.
    - A table test checks show and hide for the owner, a manager, an employee, a stranger and a request without a token (401).
    - An owner's show and an admin's hide sent at the same time never end with a public business whose latest moderation event is `HIDE`.
    - Listing 24 businesses runs the same number of SQL queries as listing one.
    - Paging through 30 businesses with equal ratings returns each exactly once.
    - The search texts `%`, `_`, `'` and `\` return neither an error nor all businesses.
    - No sequence of hide, change of the name and show makes a name public that no admin has approved.
    - A migration test checks `published_at` of existing published, hidden, waiting and draft rows, with and without an `APPROVE` event, and that `down` followed by `up` works.
    - `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm --filter @salonhub/api test:db` pass.

## 2. Frontend

- [ ] 2.1 Frontend: header, footer, home page and results pages
  - **Description:** The home page and the four results pages, laid out like the reference with SalonHub tokens. See design sections 7 to 10.
  - **Required changes:**
    - `queries/public.ts` with its own package entry, keys in `queryKeys`, and `apps/web/src/lib/server-api.ts`. `Providers` clears the cache only when a session ends.
    - `BusinessCard`, `CoverImage`, `Rating`, `Badge` and `Pagination` in shared components, each with tests. `utils/media.ts`, and `NEXT_PUBLIC_MEDIA_URL` in `.env.example`.
    - `SiteHeader` and `SiteFooter` in the layout; `LocaleSwitcher` keeps the query parameters.
    - `SearchForm`, `CategoryNav`, `SearchResults`, `lib/search.ts`, the home page, and the results pages with localized paths, `not-found.tsx` and `error.tsx`.
    - Titles, descriptions, canonical addresses and `noindex` rules. All texts in `en.json` and `ua.json`; the placeholder texts of the old home page are removed.
  - **Acceptance criteria:**
    - Component and query tests cover each scenario of the `home-page` and `search-results` specs.
    - Table tests of `searchHref` and `parseSearch` cover every combination of city and category in both languages, and invalid values.
    - The HTML answer of the home page and a results page, read without running scripts, contains the names of the businesses.
    - `pnpm build` passes while the API is not running.
    - A test checks that public data stays in the cache when a visitor opens a page, and that private data is removed after logout.
    - Existing pages (login, registration, profile, business management) work with the new header and footer, and their tests pass without changes to their expectations.
    - Texts contain no numbers of clients or claims such as "the largest", and no text is copied from the reference.
    - The message key test passes; there are no hard-coded texts or colors; `pnpm lint` and `pnpm typecheck` pass.

- [ ] 2.2 Frontend: public business page
  - **Description:** The page of one business with services, description, team, reviews, contacts and hours. See design sections 5 and 9.
  - **Required changes:**
    - Page `/business/[slug]` with its localized path, the permanent redirect from an old slug, `not-found.tsx` and `error.tsx`.
    - An infinite query for reviews that starts with the reviews from the server.
    - Search for services, contacts, directions link, week with the current day of the business.
    - Title, description and alternates. All texts in `en.json` and `ua.json`.
  - **Acceptance criteria:**
    - Component and query tests cover each web scenario of the `business-preview` and `reviews` specs.
    - An old address answers with 308 and the current address in the same language; an unknown one with 404.
    - A test with a fixed clock checks the marked day for a client in another time zone.
    - A business with only the required data shows no empty section, and no text such as "null" or "undefined".
    - A routing test checks the EN and UA address of the page.
    - The message key test passes; there are no hard-coded texts or colors; `pnpm lint`, `pnpm typecheck` and `pnpm build` pass.

- [ ] 2.3 Frontend: hide and show a business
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
    - In both languages: complete a business, send it for approval, approve it in the admin panel, find it on the home page, by city, by category and by the name of its service, and open its page from the card.
    - Hide the business: its page gives 404 and it is gone from all lists at the next request. Show it again: it is back. Hide it, change its name and show it: it waits for approval.
    - Change its web address: the old address leads to the new one.
    - Hide it as an admin (with SQL: status and a `HIDE` event): the owner sees the reason and cannot show it.
    - On an empty database the home page and `/en/salons` look complete and offer to add a business.
    - Stop the API: the home page still opens, and the results and business pages show an error with a way to try again.
    - All pages are usable at 375 px width without horizontal scrolling of the page, and with the keyboard only.
    - Images that do not exist and businesses without images show the placeholder.

## Workflow follow-up

- Archive `add-business-management`, `add-procedure-employee-management` and `add-admin-panel` before this change.
- When syncing the specs, update the Purpose sections (story, field lists, links) of all modified specs. Deltas do not change that text. The most outdated ones are `business/business-status` (transitions, who may leave `HIDDEN`) and `business/business-listing` (text, sorting, card content).
- Add a link to `business/business-publication` in `business/business-home` and `business/business-submission`.
