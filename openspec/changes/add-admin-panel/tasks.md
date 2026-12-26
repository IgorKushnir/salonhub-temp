# Tasks

Order: 1.1 → 1.2 and 1.3 in either order → 2.1 → 2.2 and 2.3 in either order → 3.1. The changes `add-business-management` and `add-procedure-employee-management` must be implemented first.

## 1. Backend

- [ ] 1.1 Shared and backend: admins, invites and the command for the first admin
  - **Description:** The admin right, its guard, inviting and removing admins, and the server command. See design sections 1 to 4 and 10.
  - **Required changes:**
    - `schemas/admin.ts`: `AdminSchema`, `AdminInviteSchema`, `CreateAdminInviteSchema`, `CreatedAdminInviteSchema`, the contracts for preview and accept. `schemas/records.ts`: `AdminInviteRecordSchema`. `schemas/identity.ts`: `is_admin` in `UserSchema`. `rules/admin.ts`: the lifetime.
    - `User.is_admin`, entity `AdminInvite`, and one reversible migration, exported from `migrations/index.ts`, which also contains the columns of tasks 1.2 and 1.3.
    - `AdminGuard`; an admin module with controllers for admins and invites, and the two endpoints for invited people. Error codes `ALREADY_ADMIN`, `INVITE_OTHER_EMAIL`, `INVITE_NOT_VALID`, `OWN_RECORD`.
    - `apps/api/src/admin/invite.ts` with the package script `admin:invite`.
    - `UserService.remove`: the admin right and the invites.
    - `docs/admin.md`: creating the first admin locally and in production, inviting, removing, what to do when no admin is left. `docs/data-model.md`: the new column, table, index and constraints.
  - **Acceptance criteria:**
    - `*.db.test.ts` HTTP tests cover each API scenario of the `admins`, `admin-invites`, `user-preview` and `user-deletion` specs of this change.
    - A test reads all routes registered below `/admin` and checks that each answers 401 without a token and 403 to a signed-in business owner, so a new route without the guard fails the test.
    - Two simultaneous acceptances of one invite give one 204 and one 409 `INVITE_NOT_VALID`.
    - The database contains only the hash of a token, and no response except the creation contains the token.
    - With plain SQL, `is_admin = true` for a deleted user fails with SQLSTATE `23514`.
    - The command, run as written in `docs/admin.md` on an empty database, prints a link that makes a new account an admin. Without an email it exits with a non-zero code and creates no row.
    - `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm --filter @salonhub/api test:db` pass.

- [ ] 1.2 Shared and backend: sending for approval, waiting list, details and decision
  - **Description:** The owner's endpoint, the admin endpoints for businesses, and the new approval after changes. See design sections 4 to 8 and 10.
  - **Required changes:**
    - `schemas/admin.ts`: `AdminBusinessItemSchema`, `AdminBusinessDetailsSchema`, `ReviewDecisionSchema`. `schemas/business-details.ts`: `submitted_at`, `missing_for_review`, `latest_decision`.
    - `rules/business.ts`: the new transition, `REVIEWED_BUSINESS_FIELDS`, `needsNewReview`.
    - `Business.submitted_at` with its constraint and partial index.
    - `BusinessService`: access and `submitted_at` in `submitForReview`; version and completeness in `moderate`; the new approval in `update`. Error code `BUSINESS_CHANGED`.
    - `POST /businesses/:id/submit` and the admin controller for businesses with DTOs.
    - `docs/data-model.md`: `submitted_at`, the statuses and which fields need a new approval.
  - **Acceptance criteria:**
    - `*.db.test.ts` HTTP tests cover each API scenario of the `business-queue`, `business-review`, `business-submission`, `business-status`, `business-editing`, `business-listing` and `moderation-events` specs of this change.
    - A contract test compares all keys, at every level, of a listed and of a detailed business with a fixed list. The test data has an owner and employees with phone, email and birthday or start date, a client and a visit; none of these values appears anywhere in the JSON text of the answers.
    - A change of the name and an approval sent at the same time never end with a public business whose name was not in the version the admin saw.
    - Table tests of `needsNewReview` cover every status, each of the three fields, unchanged values, and a description set to null.
    - The number of SQL queries for the details does not depend on the number of procedures and employees.
    - A migration test checks `submitted_at` of existing rows in every status, and that `down` followed by `up` works.
    - `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm --filter @salonhub/api test:db` pass.

- [ ] 1.3 Shared and backend: answering suggestions for the catalog
  - **Description:** The admin endpoints for suggested categories and groups. See design section 9.
  - **Required changes:**
    - `schemas/admin.ts`: `AdminSuggestionSchema`, `SuggestionDecisionSchema`.
    - `decided_by` on the suggestion entity; the admin controller for suggestions and its service with DTOs.
    - Error codes `SUGGESTION_DECIDED`, `RESULT_NOT_AVAILABLE`, `SLUG_TAKEN`, `CATEGORY_NOT_AVAILABLE`.
    - `docs/data-model.md`: `decided_by`; `docs/admin.md`: how to answer suggestions and choose names and slugs.
  - **Acceptance criteria:**
    - `*.db.test.ts` HTTP tests cover each API scenario of the `suggestion-review` spec.
    - Two simultaneous answers give one 204 and one 409 `SUGGESTION_DECIDED`, and at most one new catalog entry.
    - After adding a category, a business creates a procedure in its group `other`. After adding a group, `other` is still last in `GET /catalog`.
    - Running the seed after adding entries changes nothing.
    - A contract test compares all keys of a listed suggestion with a fixed list.
    - `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm --filter @salonhub/api test:db` pass.

## 2. Frontend

- [ ] 2.1 Frontend: admin panel
  - **Description:** The list of waiting businesses, the page of one business with the decision, the page of admins and the invite page. See design section 11.
  - **Required changes:**
    - `queries/admin.ts` with keys in `queryKeys`. `Badge` in shared components with tests, if it does not exist yet.
    - `RequireAdmin`, the layout with `Sidebar`, and the link in the header.
    - The pages `/admin`, `/admin/businesses/[business_id]`, `/admin/admins` and `/admin/invite/[token]` with localized paths and `noindex`; `no-referrer` on the invite page.
    - Dialogs to approve, reject, remove an admin and revoke an invite. All texts in `en.json` and `ua.json`.
  - **Acceptance criteria:**
    - Component and query tests cover each web scenario of the `admins`, `admin-invites`, `business-queue` and `business-review` specs.
    - A test checks that a signed-in user who is not an admin triggers no request to `/admin`.
    - A test checks that a typed reason stays after `BUSINESS_CHANGED`.
    - A routing test checks the EN and UA address of each new page.
    - The JavaScript loaded by the home page contains no code of the admin pages.
    - The message key test passes; there are no hard-coded texts or colors; `pnpm lint`, `pnpm typecheck` and `pnpm build` pass.

- [ ] 2.2 Frontend: approval for owners
  - **Description:** The approval block on the business home page, the note on the creation page, the statuses in the list and the warning on the info page. See design sections 7, 8 and 11.
  - **Required changes:**
    - `useSubmitBusinessMutation`, which updates the cached details and the list of businesses.
    - The approval block with status, missing parts with links, reason and button. It replaces the status display of the home page.
    - Status texts in the list of businesses, and the note on the creation page.
    - Warning on the info page with `ConfirmModal`, based on `needsNewReview`. All texts in `en.json` and `ua.json`.
  - **Acceptance criteria:**
    - Component and query tests cover each web scenario of the `business-submission`, `business-editing` and `businesses` specs of this change.
    - Existing tests of the home, info and creation pages pass; only expectations about the status display change.
    - A table test checks the block for every status and each of the three roles.
    - The message key test passes; there are no hard-coded texts or colors; `pnpm lint`, `pnpm typecheck` and `pnpm build` pass.

- [ ] 2.3 Frontend: suggestions in the admin panel
  - **Description:** The page with waiting suggestions and the three answers. It uses the layout of task 2.1. See design sections 9 and 11.
  - **Required changes:**
    - Queries for suggestions in `queries/admin.ts`.
    - Page `/admin/suggestions` with its localized path and `noindex`, and its item in the `Sidebar`.
    - Dialogs to add, use an existing entry and reject. All texts in `en.json` and `ua.json`.
  - **Acceptance criteria:**
    - Component and query tests cover each web scenario of the `suggestion-review` spec.
    - A routing test checks the EN and UA address of the page.
    - The message key test passes; there are no hard-coded texts or colors; `pnpm lint`, `pnpm typecheck` and `pnpm build` pass.

## 3. Integration check

- [ ] 3.1 Check the whole flow in a browser
  - **Description:** Confirm that API and web work together on the local database.
  - **Required changes:** none, except fixes for problems found.
  - **Acceptance criteria:**
    - On an empty database: create the first admin with the command, invite a second one from the panel, and accept with a second account in another browser session.
    - In both languages: complete a business, send it, reject it with a reason, see the reason as the owner, correct and send it again, approve it, and see it as approved.
    - Change the name of the approved business: the warning appears, the business waits again and is marked in the list as changed after approval.
    - Open a business in the panel, change its description as the owner, then approve: the panel refuses and shows the new text.
    - Suggest a group and a category as an owner. Add both in the panel, then see the answers as the owner and move a procedure to the new group. Reject a third suggestion and see the reason.
    - Remove the second admin while their panel is open: their next action is refused.
    - The network answers of the panel contain no phone or email of the owner or an employee.
    - All pages are usable at 375 px width without horizontal scrolling, and with the keyboard only.

## Workflow follow-up

- Archive `add-business-management` and `add-procedure-employee-management` before this change, and this change before `add-public-marketplace`.
- When syncing the specs, update the Purpose sections (story, field lists, links) of the modified specs. Deltas do not change that text. The most outdated ones are `business/business-status` (allowed transitions), `business/business-editing` (which fields need a new approval) and `user/user-preview` (`is_admin` in the private view).
- `business/business-home` says that submitting for review is not available yet. Replace that with a link to `business/business-submission`.
