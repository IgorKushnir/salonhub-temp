# Tasks

Order: 1 → 2 → 3. Tasks 2.1 and 2.2 can be done in either order. The change `add-business-management` must be implemented first.

## 1. Backend

- [ ] 1.1 Shared and backend: catalog groups, suggestions, procedure CRUD, employee CRUD and invites
  - **Description:** Contracts, migration, seed and endpoints for procedures, employees, invites and suggestions. See design sections 1 to 11.
  - **Required changes:**
    - `schemas/procedure.ts`, `schemas/employee.ts`, `schemas/catalog.ts`, `schemas/business-details.ts`: the contracts of design section 2; no template schemas, no `PENDING`. `schemas/records.ts`: `ProcedureRecordSchema`, `EmployeeRecordSchema`. `schemas/catalog-suggestion.ts`: the contracts of design section 11.
    - `rules/catalog.ts`: a tree of two levels. `rules/procedure.ts`: remove `canTransitionProcedureStatus` and `procedureName`. `utils/money.ts`: `toMinorUnits`, `fromMinorUnits`.
    - Entities and one reversible migration, exported from `migrations/index.ts`: procedure name and status, no templates, `is_active`, `deleted_at` on both tables, their three checks, `uq_employees_user`, `uq_employee_invites_pending`, and the table `catalog_suggestions` with its constraints and index.
    - `seed-data.ts` and `seed.service.ts`: the groups of all 11 categories with `other` as the last one, no templates.
    - Procedure, employee, invite and suggestion controllers with DTOs and modules; `GET /businesses/working`.
    - `ProcedureService`, `EmployeeService` and an invite service; `BusinessAccessService.actor`, `listBookable` and `notifyStaff` ignore inactive employees.
    - Error codes `GROUP_NOT_AVAILABLE`, `OTHER_BUSINESS`, `OWN_RECORD`, `MASTER_MUST_BE_BOOKABLE`, `APPOINTMENTS_IN_THE_WAY`, `EMPLOYEE_HAS_ACCOUNT`, `EMPLOYEE_INACTIVE`, `EMPLOYEE_EMAIL_REQUIRED`, `INVITE_NOT_VALID`, `ALREADY_EMPLOYEE`, `CATEGORY_NOT_AVAILABLE`, `ALREADY_IN_CATALOG`, `ALREADY_SUGGESTED`, `TOO_MANY_SUGGESTIONS`.
    - Update `docs/data-model.md`: catalog of two levels, `is_active`, `deleted_at`, `catalog_suggestions`, the new indexes and checks.
  - **Acceptance criteria:**
    - `*.db.test.ts` HTTP tests cover each API scenario of the changed specs in `procedure`, `procedure-group`, `category`, `catalog-suggestion`, `employee`, `employee-invite`, `employee-procedure`, `shift-template` and `business`.
    - A table test checks every endpoint of design section 1 below `/businesses/:business_id` for the owner, a manager, an employee, an inactive manager, a stranger and a request without a token (401).
    - Two simultaneous acceptances of one invite give one 200 and one 409 `INVITE_NOT_VALID`. Two simultaneous invites for one employee leave one `PENDING` row.
    - Two simultaneous equal suggestions of one business give one 201 and one 409 `ALREADY_SUGGESTED`. With 9 pending suggestions, two simultaneous different ones leave 10.
    - Saving a set of procedures keeps the `price` and `duration_min` of a pair that stays.
    - A failed creation of an employee with a foreign procedure leaves no row in `employees` and `employee_shift_templates`.
    - After deleting an employee without history, no row in any table refers to their id, including `media`.
    - After deleting a procedure and an employee with a past appointment, the appointment row is unchanged, both records have `deleted_at`, and neither has assignments left.
    - With plain SQL, each of these fails with SQLSTATE `23514`: `is_active = false` for an owner, `is_active = true` for a deleted employee, `status = 'ACTIVE'` for a deleted procedure.
    - The database contains only the hash of an invite token, and no response except the creation contains the token.
    - A migration test starts with a procedure from a template, one with a custom name and one `PENDING`, and checks names and statuses after `up`, and that `down` followed by `up` works.
    - A seed test compares categories, groups and their order with the list in the `procedure-groups` spec, and checks that a second run changes nothing and that the six old groups keep their ids.
    - `grep -ri "procedure_template\|template_id\|custom_name"` finds matches only in migrations and their tests.
    - `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm --filter @salonhub/api test:db` pass.

## 2. Frontend

- [ ] 2.1 Frontend: procedures
  - **Description:** The list of procedures, the pages to create and edit one, and suggestions, laid out like the reference with SalonHub tokens. See design sections 11 and 12.
  - **Required changes:**
    - `queries/procedure.ts` and `queries/catalog-suggestion.ts` with keys in `queryKeys`.
    - `Switch` and `DurationInput` in shared components, each with tests.
    - Pages `/procedures`, `/procedures/new` and `/procedures/[procedure_id]` with localized paths and `noindex`.
    - The dialog to suggest a category or group, and the section with answers on the procedures page.
    - Card on the business home page. Home page and procedure pages follow `my_role`.
    - Delete confirmation with `ConfirmModal`. All texts in `en.json` and `ua.json`.
  - **Acceptance criteria:**
    - Component and query tests cover each web scenario of the `procedures`, `procedure-editing`, `procedure-listing` and `procedure-deletion` specs, `catalog-suggestions`, the performers part of `employee-procedures`, and `business-editing`.
    - A test checks that sending a suggestion triggers no request to save the procedure.
    - A test checks that the prices `0.29`, `1000.1` and `1000.50` are sent as 29, 100010 and 100050.
    - A routing test checks the EN and UA address of each new page.
    - The message key test passes; there are no hard-coded texts or colors; `pnpm lint`, `pnpm typecheck` and `pnpm build` pass.

- [ ] 2.2 Frontend: employees and invites
  - **Description:** The list of employees, the page with three tabs, the invite block and the page that accepts an invite. See design sections 9 and 12.
  - **Required changes:**
    - `queries/employee.ts` and `queries/invite.ts` with keys in `queryKeys`.
    - `Tabs` in shared components with tests, and `Switch` if 2.1 has not added it.
    - Pages `/employees`, `/employees/new`, `/employees/[employee_id]` and `/invite/[token]` with localized paths and `noindex`.
    - Card on the business home page, and the section "Where I work" in the list of businesses.
    - Delete confirmation, with a message when upcoming visits are in the way. All texts in `en.json` and `ua.json`.
  - **Acceptance criteria:**
    - Component and query tests cover each web scenario of the `employees`, `employee-editing`, `employee-listing`, `employee-deletion`, `employee-invites`, `shift-templates` and `business-listing` specs, and the employee page part of `employee-procedures`.
    - `Tabs` can be used with the arrow keys, and a test checks its `tab`, `tablist` and `tabpanel` roles.
    - A test checks that the invite link has the language of the page and disappears after a reload.
    - A routing test checks the EN and UA address of each new page.
    - The message key test passes; there are no hard-coded texts or colors; `pnpm lint`, `pnpm typecheck` and `pnpm build` pass.

## 3. Integration check

- [ ] 3.1 Check the whole flow in a browser
  - **Description:** Confirm that API and web work together on the local database.
  - **Required changes:** none, except fixes for problems found.
  - **Acceptance criteria:**
    - In both languages: create two procedures in different categories and an employee who performs one of them; reload each page and see the saved values; the assignment is visible from both sides.
    - Suggest a group while creating a procedure, save the procedure in "Other", and see the suggestion as waiting on the procedures page.
    - Invite the employee, accept the link with a second account in another browser session, and see the business under "Where I work". As an `EMPLOYEE`, that account can change only its own hours.
    - Switch the employee off: the second account loses access at its next request.
    - Delete a procedure and an employee that have a past appointment (added with SQL): both disappear from the lists, and the appointment row stays.
    - Try to delete an employee with a future appointment: the page explains that the visit is in the way.
    - All pages are usable at 375 px width without horizontal scrolling.

## Workflow follow-up

- Archive `add-business-management` before this change.
- `procedure-template/procedure-templates` has no requirements left. Remove the spec and its folder when archiving, together with the links to it in `procedures`, `categories`, `category-listing` and `procedure-groups`.
- When syncing the specs, update the Purpose sections (story, field lists, links) of all modified specs. Deltas do not change that text. The most outdated ones are `procedures`, `procedure-editing`, `procedure-groups`, `categories` and `category-listing` (templates and approval), `procedure-deletion` (soft delete), and `employees`, `employee-editing`, `employee-listing` and `employee-invites` (active flag, deletion, invite link).
