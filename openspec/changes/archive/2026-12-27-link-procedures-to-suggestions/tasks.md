# Tasks

Order: 1 → 2.

## 1. Backend

- [x] 1.1 Shared and backend: link procedures to suggestions and move them after an answer; verified by the acceptance criteria below
  - **Description:** Contracts, migration and services, so that a procedure can use a suggestion and follows its answer. See design decisions 1 to 5.
  - **Required changes:**
    - `schemas/catalog-suggestion.ts`: `nearest_category_id` in the create and form schemas, required for `CATEGORY` and refused for `GROUP`; `nearest_category` in `CatalogSuggestionSchema`. `schemas/admin.ts`: the same in `AdminSuggestionSchema`.
    - `schemas/procedure.ts`: exactly one of `group_id` and `suggestion_id` for creation, at most one for an edit; `suggestion` in `StaffProcedureSchema`. Update `schemas/records.ts` for the new column.
    - Entities `Procedure` and `CatalogSuggestion`, and one reversible migration exported from `migrations/index.ts`: both columns, foreign keys, the index on `suggestion_id` and `ck_catalog_suggestions_nearest`.
    - `CatalogSuggestionService`: check and store the closest category.
    - `ProcedureService`: resolve a suggestion to a group and link, clear the link when a group is sent, and return the suggestion to `OWNER` and `MANAGER` only.
    - `AdminSuggestionService.decide`: lock the business before the suggestion, then move the linked procedures in the same transaction.
    - Error code `SUGGESTION_NOT_AVAILABLE`.
    - `docs/data-model.md`: the link, the closest category and the lock order.
  - **Acceptance criteria:**
    - Schema tests cover every "validation fails" scenario of the changed specs.
    - `*.http.db.test.ts` tests cover each API scenario of the changed specs in `catalog-suggestion`, `admin` and `procedure`.
    - A save and an approval of the same suggestion run simultaneously, for a creation and for an edit: both succeed without a deadlock, and the procedure is in the result with `suggestion_id` `null`.
    - An answer refused with `SLUG_TAKEN` leaves `group_id` and `suggestion_id` of all procedures unchanged.
    - After an approval, the public search finds the business by the name of the new group.
    - The public procedure response has no `suggestion` field.
    - With plain SQL, a group suggestion with `nearest_category_id` fails with SQLSTATE `23514`.
    - The migration test keeps existing suggestions and procedures through `up`, `down` and `up`.
    - `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm --filter @salonhub/api test:db` pass.

## 2. Frontend

- [x] 2.1 Frontend: choose a waiting suggestion and show what became of it; verified by the acceptance criteria below
  - **Description:** The procedure form, the dialog, the procedures page and the admin page. See design decision 6.
  - **Required changes:**
    - `ProcedureFormSchema` and `ProcedureForm`: waiting suggestions as options, the disabled group for a waiting category, the hint about "Other" and the notice after a rejection.
    - `SuggestionDialog`: a field for the closest category, filled in with the chosen one; it returns the created suggestion, which the form chooses.
    - `ProcedureList`: marks for waiting and rejected. `SuggestionList`: the texts for an approval no longer ask to move anything.
    - `AdminSuggestions`: show the closest category, and refresh the texts that describe the result of an answer.
    - Queries: creating a suggestion updates the list of suggestions, and saving a procedure also refreshes it.
    - All texts in `en.json` and `ua.json`, including the replaced `suggestions.sent`, and the message for `SUGGESTION_NOT_AVAILABLE`.
  - **Acceptance criteria:**
    - Component tests cover each page scenario of the changed specs.
    - A test sends a suggestion from a filled form and checks that name, duration, price and performers are unchanged and that the save request has `suggestion_id` and no `group_id`.
    - A test chooses a real group after a waiting suggestion and checks that the save request has `group_id` and no `suggestion_id`.
    - In the running app, in both languages: suggest a group, save the procedure, approve it as an admin, reload the procedures page, and the procedure is under the new group. The same with a category, and with a rejection.
    - The form and the dialog have no horizontal scrolling at a width of 375 px.
    - `pnpm lint`, `pnpm typecheck` and `pnpm test` pass.

## Workflow follow-up

- When the specs are synced, update the stories that the delta cannot change: `catalog-suggestions` says that SalonHub does not move the procedure, `procedures` describes using "Other" by hand, and `suggestion-review` does not mention the moves. Add `nearest_category_id` and `suggestion_id` to the technical details.
