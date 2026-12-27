# Tasks

## 1. Backend

- [x] 1.1 Client visits, review creation, business review list and replies in the API.

  **Required changes:**
  - Shared: `canReview` rule with the 24-hour constant; schemas for a client visit, the business
    review item and list query; `procedure` in `PublicReviewSchema`.
  - Migration and entity: `reviews.reply_deleted_at`, partial index on the booker of appointments;
    export from `migrations/index.ts`; update `docs/data-model.md`.
  - The endpoints of design.md; new eligibility in `ReviewService` (booker, rule, not staff of the
    business, business not deleted); reply bound to the business, refused on hidden reviews; soft
    delete with the 30-day limit.
  - Update `review.db.test.ts`, whose users are also staff or not the booker.

  **Acceptance criteria:**
  - Every API scenario in the five spec deltas has a test (unit for the rule, `*.db.test.ts` for
    HTTP and database).
  - A manager of business A gets 404 for a review of business B on all reply endpoints.
  - `pnpm --filter @salonhub/shared test`, `pnpm --filter @salonhub/api test` and `test:db` pass;
    the migration runs, reverts and runs again.

## 2. Frontend: client

- [x] 2.1 My visits page with the review form, and the procedure name on public reviews.

  **Required changes:**
  - Queries and mutation in `packages/shared/queries` with keys in `queryKeys`.
  - Shared `RatingInput` component in its own folder with tests.
  - Route `/visits` / `/vizyty`, header link, link from the booking confirmation, `noindex`.
  - Review modal; `BusinessReviews` shows the procedure.
  - Texts in `en.json` and `ua.json`.

  **Acceptance criteria:**
  - The web scenarios of `appointment/client-visits` and "Write a review from My visits" have
    component tests.
  - `RatingInput` can be used with arrow keys and each star has an accessible name.
  - `pnpm test`, `pnpm lint` and `pnpm build` pass.

## 3. Frontend: business

- [x] 3.1 Reviews page of a business with replies, and the card on its home page.

  **Required changes:**
  - Queries and mutations for the list and replies.
  - Route `/businesses/[business_id]/reviews` / `vidhuky` with `managersOnly`, filter and
    pagination; reply form, delete confirmation and toasts.
  - "Reviews" card on the business home page; texts in `en.json` and `ua.json`.
  - Add links to the new and changed specs in the Story of related main specs
    (`business-home`, `reviews`, `review-replies`, `online-booking`).

  **Acceptance criteria:**
  - The web scenarios of `review/review-listing`, "Reply on the reviews page" and "Reviews card" have
    component tests.
  - In the running app, a booked and ended visit can be reviewed, answered, and both texts appear on
    the public page in EN and UA.
  - `pnpm test`, `pnpm lint` and `pnpm build` pass.
