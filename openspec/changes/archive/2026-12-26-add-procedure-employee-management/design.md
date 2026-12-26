# Design

## Context

See proposal.md for motivation and `specs/` for behavior. What exists today:

- Tables, entities, contracts and DTOs for the catalog, procedures, employees, invites, assignments and shift templates. No controller uses them.
- `ProcedureService` has `remove` and `listBookable`, `EmployeeService` has `assignProcedure`. `permissions.ts` has `assertCanManage`, `assertCanManageSchedule` and `assertCanChangeRole`.
- `rules/employee.ts` has the invite lifetime and status. `common/crypto/hash.ts` has `createToken` and `hashToken`.
- `appointments` and `reviews` refer to employees with `RESTRICT`; everything else of an employee is removed by cascade, except `media`, which has no foreign key.
- Notifications are only queued. Nothing sends email or stores files.

This change builds on `add-business-management`, which is planned but not implemented yet. It uses from there: `BusinessAccessService.actor`, `GET /catalog`, `OwnedBusinessDetailsSchema`, the 11 categories, `RequireSignIn`, `RadioGroup`, `WorkingHoursInput`, `defaultWorkingWeek` and the pages under `/businesses/[business_id]`. If their names change during its implementation, this design follows them.

## Goals / Non-Goals

**Goals:** one save per page and one transaction per save; access rules in one place.

**Non-Goals:** restoring deleted records, shift generation, personal prices in the interface, email delivery, photos, ownership transfer.

## Decisions

### 1. Endpoints

All paths except invites and the last row start with `/businesses/:business_id`.

| Method and path               | Access                         | Body → result                                      |
| ----------------------------- | ------------------------------ | -------------------------------------------------- |
| `GET /procedures`             | any staff                      | → `StaffProcedureSchema[]`                         |
| `POST /procedures`            | owner, manager                 | `CreateProcedureSchema` → 201 `StaffProcedureSchema` |
| `GET /procedures/:id`         | any staff                      | → `StaffProcedureSchema`                           |
| `PATCH /procedures/:id`       | owner, manager                 | `UpdateProcedureSchema` → `StaffProcedureSchema`   |
| `DELETE /procedures/:id`      | owner, manager                 | → 204                                              |
| `GET /employees`              | any staff                      | → `StaffEmployeeSchema[]`                          |
| `POST /employees`             | owner, manager                 | `CreateEmployeeSchema` → 201 `StaffEmployeeSchema` |
| `GET /employees/:id`          | any staff                      | → `StaffEmployeeSchema`                            |
| `PATCH /employees/:id`        | owner, manager; own hours: all | `UpdateEmployeeSchema` → `StaffEmployeeSchema`     |
| `DELETE /employees/:id`       | owner, manager                 | → 204                                              |
| `POST /employees/:id/invite`  | owner, manager                 | → 201 `CreatedInviteSchema`                        |
| `DELETE /employees/:id/invite`| owner, manager                 | → 204, or 404 without a pending invite             |
| `POST /invites/preview`       | public, rate limited           | `{ token }` → `InvitePreviewSchema`                |
| `POST /invites/accept`        | bearer, rate limited           | `{ token }` → `{ business_id }`                    |
| `GET /catalog-suggestions`    | owner, manager                 | → `CatalogSuggestionSchema[]`                      |
| `POST /catalog-suggestions`   | owner, manager                 | `CreateCatalogSuggestionSchema` → 201 `CatalogSuggestionSchema` |
| `GET /businesses/working`     | bearer                         | → `WorkingBusinessSchema[]`                        |

- `business_id` comes from the path, so it leaves the create contracts. Each query filters by both ids, which gives 404 for a record of another business.
- The lists are not paginated. A salon has tens of procedures and employees, and the pages need all of them for grouping, search and filters. The unused `ProcedureQuerySchema` is removed.
- The invite preview is a `POST`, so that tokens do not end up in API access logs.
- `GET /businesses/working` must be registered before `GET /businesses/:id`, like `/mine`.

### 2. Contracts

- `ProcedureSchema`: `name` replaces `template_id` and `custom_name`. `PROCEDURE_STATUSES` is `ACTIVE`, `INACTIVE`. `CreateProcedureSchema` no longer computes a status; the column default does.
- `StaffProcedureSchema` = procedure + `category` and `group` (`id` and localized `name`) + `employee_ids`. The names come with the procedure, because the catalog tree leaves out inactive nodes.
- `StaffEmployeeSchema` = employee + `procedure_ids` + `weekly_hours` + `invite` (`EmployeeInviteSchema` or null; always null for an `EMPLOYEE`). The invite status goes through `resolveInviteStatus`, so an expired one is shown correctly without a background job.
- Create and update accept `employee_ids`, or `procedure_ids` and `weekly_hours`, as optional parts. One request per page is atomic and matches the single save button.
- `UpdateEmployeeSchema.role` excludes `OWNER`, as creation does already.
- `OwnedBusinessDetailsSchema` gets `my_role`, which the pages use to decide what to offer. The API checks the role anyway.
- `rules/procedure.ts`: `canTransitionProcedureStatus` and `procedureName` are removed.
- `deleted_at` never leaves the API. It is part of server-only `ProcedureRecordSchema` and `EmployeeRecordSchema` in `schemas/records.ts`, which the "matches the entities" test uses.
- `CreateEmployeeInviteSchema` is removed, because the invite uses the email of the employee.

### 3. Removing templates

**Why remove instead of leaving the table unused:** three levels in the contracts, the seed and the tree would suggest a feature that does not exist. Nothing reads templates today, and they can be added again if naming suggestions are wanted.

**Why the group stays on the procedure and the category does not:** a group belongs to exactly one category. Storing both would allow pairs that contradict each other.

Categories and groups stay in database tables filled by the seed, not in code constants: `businesses` and `procedures` refer to them with foreign keys, and `categories` already says that admins maintain them.

### 4. Access

- `BusinessAccessService.actor` also requires `is_active`. An inactive person then gets 404 everywhere, at once, because the check runs on every request.
- `PATCH /employees/:id` first checks who edits whom:
  1. `EMPLOYEE`: only their own record and only `weekly_hours` (`assertCanManageSchedule`), otherwise 403.
  2. `MANAGER` and the owner's record: 403.
  3. Own record with a different `role` or `is_active: false`: 409 `OWN_RECORD`. This covers the owner too.
- Unchanged values of protected fields are accepted, so a form may send them.

### 5. Active flag

New column `employees.is_active`, default true, and a constraint `ck_employees_owner_active` (`role <> 'OWNER' OR is_active`), because a business without an active owner could not be managed by anyone.

`is_active` is separate from `bookable`: a receptionist is active but not bookable, and switching a person on again must restore the old value.

Switching off, in one transaction with the employee row locked `FOR UPDATE`:

1. Refuse with `APPOINTMENTS_IN_THE_WAY` when there are `SCHEDULED` appointments that start in the future.
2. Set the flag and revoke the pending invite.

The trigger `tr_appointments_lock_employee` locks the same row, so an appointment cannot appear between the check and the change. The error has the shape that `ScheduleService` uses already.

`listBookable` and `NotificationService.notifyStaff` also filter by `is_active`.

### 6. Deletion

New nullable columns `procedures.deleted_at` and `employees.deleted_at`, plain columns as in `users` and `businesses`. TypeORM's `@DeleteDateColumn` would hide the names from old appointments.

Two constraints tie them to the existing flags, the way `ck_businesses_deleted` does. Every query that already asks for active records is then correct for deleted ones too:

- `ck_procedures_deleted`: `deleted_at IS NULL OR status = 'INACTIVE'`
- `ck_employees_deleted`: `deleted_at IS NULL OR NOT is_active`. With `ck_employees_owner_active` it also protects the owner.

Only the staff lists, the requests by id and the checks of sent ids need `deleted_at IS NULL`. They go through one helper per service.

In one transaction, with the row locked `FOR UPDATE`, which blocks new rows that refer to it:

1. For an employee: refuse with `APPOINTMENTS_IN_THE_WAY`, using the same check as switching off.
2. Without history: delete the row, and for an employee also their media, which has no foreign key.
3. With history: delete the assignments, revoke the pending invite, set `deleted_at` and the flag.

**Why upcoming visits block an employee but not a procedure:** a visit needs somebody to do it, but it keeps its own price and duration, so it can still take place after the procedure is gone.

**Why records without history are really removed:** nothing needs them, and mistakes and test entries would pile up.

`user_id` stays on a deleted employee. `uq_employees_user` ignores deleted rows, so the person can join again.

### 7. Assignments

Both sides save the complete set: delete the pairs that are not in it, then `INSERT ... ON CONFLICT DO NOTHING`. Pairs that stay are not touched, so personal prices survive although no page shows them yet. All ids are checked to belong to the business first (`OTHER_BUSINESS`).

A manager may choose the owner as a performer on the procedure page. That changes the procedure, not the record of the owner.

### 8. Weekly hours

`employee_shift_templates` already holds the pattern. The API replaces all rows of the employee under the row lock. The contract allows one period per weekday, although the table allows several: the page has one row per day, and breaks belong to the calendar feature.

The hours are not limited to the business hours. Availability already uses only the overlap.

`WorkingHoursInput` is reused. A closed day is simply not sent.

### 9. Invites

- The token has 256 random bits; only its hash is stored. The API returns the token once, and the web app builds the link in the current language.
- **The link works for whoever has it.** The email is not compared with the account, because the person may sign in with a phone or another address. The accept page therefore shows the account and asks for confirmation, and a manager sees who has joined.
- Two new partial unique indexes make the rules hold under concurrency:

| Index                         | Rule                                              |
| ----------------------------- | ------------------------------------------------- |
| `uq_employee_invites_pending` | One `PENDING` invite per employee                 |
| `uq_employees_user`           | A user has one employee record per business, not counting deleted ones |

- Creating locks the employee row, sets the previous pending invite to `REVOKED` (or `EXPIRED`), then inserts.
- Accepting locks the invite row, then checks the status, the employee and that the business is not deleted. `uq_employees_user` is mapped to `ALREADY_EMPLOYEE`; the rollback leaves the invite pending.
- The page sends `referrer: no-referrer` and `noindex`, because the token is in its address.
- When email delivery exists, the same token can be sent without a change to the contracts.

### 10. Migration

One hand-reviewed migration:

1. `procedures`: add `name`; fill it from `custom_name`, else from the template in the language of the business owner; make it required; drop `template_id`, `custom_name` and `ck_procedures_name`.
2. `procedures.status`: `PENDING` becomes `ACTIVE`; recreate `ck_procedures_status`; default `ACTIVE`.
3. Drop `procedure_templates`.
4. Create `catalog_suggestions`.
5. `procedures`: add `deleted_at` and its check. `employees`: add `is_active`, `deleted_at`, their checks and `uq_employees_user`. `employee_invites`: revoke all pending invites of an employee except the newest, then add `uq_employee_invites_pending`.

If one user is linked twice in a business, step 5 stops with an error instead of guessing which record is right. No endpoint could have created such data.

The seed adds the missing groups. Existing groups keep `sort` 0 and 1, which fits the order in the spec, so they need no update.

`down` recreates the table and columns and moves `name` to `custom_name`. The templates themselves come back with the old seed. Which procedures used a template, or were `PENDING`, is lost. Deleted procedures reappear as `INACTIVE`, and deleted employees reappear in the lists, because the old schema has no flag for them.

### 11. Suggestions

New table `catalog_suggestions`: `id`, `business_id` (`CASCADE`), `kind`, `category_id`, `name`, `comment`, `status`, `reason`, `result_category_id`, `result_group_id`, `created_at`, `decided_at`.

- **Why a separate table** and not inactive rows in `categories` and `procedure_groups`: those need a name in every language and a unique slug, which a suggestion does not have. A forgotten filter would also show unchecked names to everyone.
- **All columns of the answer are created here**, although only `add-admin-panel` fills them. The contract for the business is then complete, and that change adds only `decided_by`.
- Constraints: `ck_catalog_suggestions_parent` (a group has a category, a category has none) and `ck_catalog_suggestions_answer` (`APPROVED` has exactly one result, of its own kind; `REJECTED` has a reason; `PENDING` has neither).
- `uq_catalog_suggestions_pending` on `(business_id, kind, category_id, lower(name))` with `NULLS NOT DISTINCT`, `WHERE status = 'PENDING'`, is mapped to `ALREADY_SUGGESTED`.
- The limit of 10 is counted with the business row locked, so parallel requests cannot pass it.
- The comparison with the catalog ignores letter case and spaces around the name, in both languages. Similar names are left to the admin.
- `other` gets `sort` 1000, so groups added later fit before it.
- The dialog is rendered outside the procedure `<form>`. In React a submit event also bubbles out of a portal, and would otherwise save the procedure.
- The page for creating a business does not offer suggestions: a suggestion belongs to a business, which does not exist there yet.

### 12. Web

**Routes** (all `noindex`), below `/businesses/[business_id]` or `/biznesy/[business_id]`:

| Internal path                | EN   | UA                             |
| ---------------------------- | ---- | ------------------------------ |
| `/procedures`                | same | `/posluhy`                     |
| `/procedures/new`            | same | `/posluhy/nova`                |
| `/procedures/[procedure_id]` | same | `/posluhy/[procedure_id]`      |
| `/employees`                 | same | `/pratsivnyky`                 |
| `/employees/new`             | same | `/pratsivnyky/novyi`           |
| `/employees/[employee_id]`   | same | `/pratsivnyky/[employee_id]`   |

The invite page is `/invite/[token]`, in Ukrainian `/zaproshennia/[token]`.

- **Queries**: `queries/procedure.ts`, `queries/employee.ts`, `queries/invite.ts` and `queries/catalog-suggestion.ts`. Saving a procedure also invalidates the employees of the business and the other way round, because both show the assignments. Accepting an invite invalidates the lists of businesses.
- **Forms**: create and edit share one form component per entity. Selects, checkboxes and hours use `watch` and `setValue`, as in the profile form. All tabs belong to one form and stay mounted, so no value is lost.
- **Money**: `toMinorUnits` and `fromMinorUnits` in `utils/money.ts`. The first rounds, because `1000.1 * 100` is not an integer in floating point.
- **Procedure picker**: the existing `TreeSelect` with categories as branches, plus the list of chosen procedures.
- **Search and filters** run in the browser on the loaded list.

**New shared components**, each with tests: `Tabs` (keyboard support, a mark on tabs with errors), `Switch` (`ToggleSwitch` is a button group, not an on/off control) and `DurationInput` (hours, and minutes in steps of 5, plus the stored value when it is different).

## Risks / Trade-offs

- [Typed names are inconsistent between businesses and exist in one language] → the category and group carry navigation and SEO, and they are translated.
- [Without approval, a business can type anything as a name] → the business itself is still reviewed before publication, and an admin can hide it.
- [A forwarded invite link gives access to the wrong person, possibly as a manager] → single use, 7 days, revocable; the manager sees that the invite was used and can switch the person off.
- [Weekly hours do not make anyone bookable until shifts are generated] → the tab says that the hours are the usual week and that the calendar comes later.
- [A published business can switch off all its procedures] → it then offers nothing to book. This is the same as a business without free time.
- [Nobody can answer suggestions until `add-admin-panel` is released] → they wait and are not lost; "Other" works without an answer.
- [Many procedures may end up in "Other"] → their names show which groups are missing.
- [Deleting cannot be undone by the business] → the confirmation says so, and switching off is there for a temporary break. The data of records with history is still in the database.
- [Removing templates cannot be fully undone] → only seeded templates exist, and names are kept.

## Migration Plan

1. Implement and archive `add-business-management` first.
2. Run the migration, then the seed. Without the seed most categories have no groups, and no procedure can be created in them.
3. Deploy the API, then the web app.
4. Rollback: deploy the previous version, revert the migration and run the old seed. New groups stay and do no harm.
