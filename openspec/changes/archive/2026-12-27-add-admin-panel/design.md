# Design

## Context

See proposal.md for motivation and `specs/` for behavior. What exists today:

- `BusinessService.submitForReview` and `moderate` work inside a transaction with the business row locked. `assertReadyForReview` names what is missing. `moderation_events` is insert-only, enforced by a trigger. None of this has an endpoint.
- `moderate` accepts any user id as `admin_id`. No table or contract knows what an admin is.
- `BusinessService.search` returns only `PUBLISHED` businesses, but no controller and no page uses it yet. The placeholder page `/[city]/salons` shows no businesses.
- `AuthGuard` reads the session on every request. Access tokens contain only the user and session id.
- Emails typed at registration are not verified; `email_verified_at` is set only by a provider sign-in. The API cannot send email.
- `common/crypto/hash.ts` has `createToken` and `hashToken`; `rules/employee.ts` has `resolveInviteStatus`. `Sidebar` exists and is unused.
- `apps/api` already depends on `@salonhub/internationalization`, which holds the localized paths.

This change builds on two planned changes. From `add-business-management`: `BusinessAccessService.actor`, `assertIsOwner`, `OwnedBusinessDetailsSchema`, `BusinessRecordSchema`, `businesses.deleted_at`, `PATCH /businesses/:id`, `RequireSignIn`, the business home, info and creation pages. From `add-procedure-employee-management`: `procedures.name`, `deleted_at`, `is_active`, `my_role`, the invite page and its handling of tokens, `catalog_suggestions` and the group `other`. If their names change during implementation, this design follows them.

## Goals / Non-Goals

**Goals:** the admin right is checked in one place; private data cannot reach the panel even by mistake; no way around the approval.

**Non-Goals:** roles or permissions among admins, a general audit log of what admins read, a separate admin application, a comparison with the last approved version.

## Decisions

### 1. How a user is marked as admin

New column `users.is_admin`, not null, default false, and a constraint `ck_users_admin_deleted` (`deleted_at IS NULL OR NOT is_admin`).

- **Why not a role in the access token**: a token lives 15 minutes, so a removed admin would keep the right until it expires. `AdminGuard` runs after `AuthGuard` and reads the column on every request. Admin requests are rare, so one more query does not matter.
- **Why not a separate table of admins or a role enum**: there is one kind of admin and one yes-or-no question. A role can replace the column when a second kind exists.

`is_admin` is added to `UserSchema`, the private view, so the web app can show the link. `UpdateUserSchema`, `RegisterUserSchema` and `CreateUserSchema` are strict objects without it, and `PublicUserSchema` picks its fields, so it can be neither set nor leaked there.

### 2. The first admin

`pnpm --filter @salonhub/api admin:invite <email> [en|ua]` runs `apps/api/src/admin/invite.ts`, built like `seed.ts`. It creates an invite with `created_by` null and prints the link, made from `NEXT_PUBLIC_SITE_URL` and the localized path in `routing.pathnames`. In production it runs as `node dist/admin/invite.js <email>`.

| Alternative                      | Why not                                                                                        |
| -------------------------------- | ---------------------------------------------------------------------------------------------- |
| SQL that sets the column         | Easy to hit the wrong account, needs database access by hand, leaves no trace                    |
| Email in an environment variable | Whoever registers that email first would become admin, because registration does not verify it |
| Seeded admin with a password     | A known or shared password for the most powerful account                                       |

With the command there is one way to become an admin, one set of tests, and a way back when no admin is left. Whoever can run it can change the database anyway, so it opens nothing new.

### 3. Invites

New table `admin_invites`: `id`, `email`, `token_hash` (unique), `status`, `expires_at`, `created_by` and `accepted_by` (both to `users`, `SET NULL`), `created_at`. A partial unique index `uq_admin_invites_pending` on `lower(email)` `WHERE status = 'PENDING'` keeps one pending invite per email.

- `employee_invites` is not reused: its `employee_id` is required, and its rules are weaker on purpose. `INVITE_STATUSES`, `resolveInviteStatus`, `createToken` and `hashToken` are reused.
- The lifetime is `ADMIN_INVITE_TTL_HOURS = 48` in `rules/admin.ts`.
- **The email must match**, unlike for employees. This stops a forwarded link from working for just anyone. It is not proof of ownership: a person with the link who also knows the email could register it if it is still free. Requiring `email_verified_at` would exclude everyone who signs in with a password, because SalonHub cannot verify emails yet. When it can, this check should require a verified email.
- Therefore the preview and the error `INVITE_OTHER_EMAIL` do not name the invited email.
- **Accepting**, in one transaction: lock the invite `FOR UPDATE`, check status and expiry, lock the user, compare the emails without letter case, set `is_admin`, then set `ACCEPTED` and `accepted_by`. Any refusal leaves the invite pending.
- **Creating** revokes the pending invite of that email first. Two simultaneous creations end in one success and one 409 `UNIQUE_CONFLICT` from the existing filter.
- **Removing an admin** clears `is_admin` and revokes the pending invites they created, in one transaction. Otherwise a removed admin could come back with a link prepared earlier.

Two admins may remove each other at the same moment and leave none. The command covers this, so there is no lock for it.

### 4. Endpoints

| Method and path                      | Access               | Body → result                                             |
| ------------------------------------ | -------------------- | --------------------------------------------------------- |
| `POST /businesses/:id/submit`        | owner                | → `OwnedBusinessDetailsSchema`                            |
| `GET /admin/businesses`              | admin                | `PaginationSchema` → page of `AdminBusinessItemSchema`    |
| `GET /admin/businesses/:id`          | admin                | → `AdminBusinessDetailsSchema`                            |
| `POST /admin/businesses/:id/decision`| admin                | `ReviewDecisionSchema` → `AdminBusinessDetailsSchema`     |
| `GET /admin/catalog-suggestions`     | admin                | `PaginationSchema` → page of `AdminSuggestionSchema`      |
| `POST /admin/catalog-suggestions/:id/decision` | admin      | `SuggestionDecisionSchema` → 204                          |
| `GET /admin/admins`                  | admin                | → `AdminSchema[]`                                         |
| `DELETE /admin/admins/:id`           | admin                | → 204                                                     |
| `GET /admin/invites`                 | admin                | → `AdminInviteSchema[]`, only pending and not expired     |
| `POST /admin/invites`                | admin                | `CreateAdminInviteSchema` → 201 `CreatedAdminInviteSchema`|
| `DELETE /admin/invites/:id`          | admin                | → 204                                                     |
| `POST /admin-invites/preview`        | public, rate limited | `{ token }` → `{ expires_at }`                            |
| `POST /admin-invites/accept`         | bearer, rate limited | `{ token }` → 204                                         |

- Every controller below `/admin` carries `@UseGuards(AuthGuard, AdminGuard)` on the class. The two endpoints for invited people live outside `/admin`, so that prefix has no exceptions.
- The decision endpoint takes only `APPROVE` and `REJECT`. `HIDE` and `UNHIDE` stay in the service without an endpoint.
- An admin may decide about a business they own. With one or two admins at the start, forbidding it would block their own salon. The log shows who decided.

### 5. Private data

The rule is an allow list: admin contracts are new, narrow schemas, and every answer is parsed with them, which drops unknown fields. `EmployeeSchema`, `BusinessSchema` and `UserSchema` are not extended or reused as a whole.

- `AdminBusinessItemSchema`: `id`, `name`, `type`, `category`, `city`, `submitted_at`, `approved_before`.
- `AdminBusinessDetailsSchema`: `id`, `slug`, `name`, `type`, `category`, `description`, `phones`, `social_links`, `currency`, `timezone`, `status`, `submitted_at`, `updated_at`, `owner` (`first_name`, `last_name`), `location` with the names of city and district, `working_hours`, `procedures`, `employees`, `decisions`, and `missing_for_review`.
- `procedures`: `id`, `name`, `category`, `group`, `duration_min`, `price`, `price_type`, `status`, `online_booking`, `employee_ids`.
- `employees`: `id`, `first_name`, `last_name`, `position`, `role`, `is_active`, `bookable`.

The queries also select only these columns, so private values do not even reach the process that builds the answer. A contract test compares all keys, at every level, with a fixed list. Whoever adds a field has to change that list on purpose.

Descriptions and procedure names are free text. If an owner types a private phone there, the admin sees it, as clients would.

**Which businesses**: those with `submitted_at` and without `deleted_at`. A draft that was never sent is the owner's private work, so the panel answers 404.

### 6. Submission and decision

New column `businesses.submitted_at`, nullable, set each time a business enters `PENDING_REVIEW`. It orders the list. `ck_businesses_submitted` (`status <> 'PENDING_REVIEW' OR submitted_at IS NOT NULL`) guarantees that no waiting business is missing there. A partial index on `(submitted_at, id)` `WHERE status = 'PENDING_REVIEW'` serves it.

`submitForReview` gets the access check (`actor`, `assertIsOwner`) and sets `submitted_at`.

`moderate` gets two more checks under its row lock:

1. **Version.** `ReviewDecisionSchema` contains the `updated_at` that the admin saw. If the business has another one now, the answer is 409 `BUSINESS_CHANGED`. Without this, an owner could swap the description between reading and approval, which would defeat the purpose. The comparison uses milliseconds, because JavaScript dates have no microseconds.
2. **Completeness**, for `APPROVE` only, with the same `assertReadyForReview`.

`updated_at` also changes with phones or social links, so the admin sometimes has to look again without need. Procedures, employees and location do not change it: they need no approval later either, and a separate version counter over five tables would not be worth it.

### 7. New approval after changes

`BusinessService.update` locks the row, compares `name`, `description` and `category_id` with the stored values, and, if one differs and the status is `PUBLISHED`, writes the new values, `PENDING_REVIEW` and `submitted_at` in the same statement. There is no moment in which unapproved text is public.

The list of fields and the rule are in `packages/shared/src/rules/business.ts` (`REVIEWED_BUSINESS_FIELDS`, `needsNewReview(before, changes)`), because the info page uses the same rule for its warning. `BUSINESS_STATUS_TRANSITIONS.PUBLISHED` gets `PENDING_REVIEW`.

**Why the business is not public meanwhile:** this was a product decision. The alternative, showing the last approved version until the new one is approved, needs a second copy of the fields and makes every public query choose between two versions. It can be added later without changing the statuses.

Completeness is not checked here. A business that has lost its last procedure would otherwise be unable to correct its name. The approval checks it.

### 8. What owners see

`OwnedBusinessDetailsSchema` gets:

- `submitted_at`.
- `missing_for_review`: a list of `location`, `working_hours`, `active_procedure`. It uses the function behind `assertReadyForReview`, so the page and the check cannot disagree.
- `latest_decision`: `action`, `reason` and `created_at` of the newest moderation event, or null. No admin id.

### 9. Suggestions for the catalog

`SuggestionDecisionSchema` is a union by `action`:

- `ADD`: `name` in every language and `slug`.
- `USE_EXISTING`: `target_id`.
- `REJECT`: `reason`.

One transaction: lock the suggestion `FOR UPDATE`, answer `SUGGESTION_DECIDED` unless it is `PENDING`, do the action, then set the status, result, `decided_at` and `decided_by`.

- **Adding** locks the parent category, or takes an advisory lock for a new category, so two additions do not get the same `sort`. A new group gets the highest `sort` below `other` plus one. A new category gets the highest plus one, and its group `other` is created with it, because no procedure can be saved in a category without groups. The unique constraints on slugs are mapped to `SLUG_TAKEN`.
- **Names and slug are checked by the admin**, because a suggestion is one text in one language. The page puts a text with Cyrillic letters into the Ukrainian name, any other into the English one, and proposes the slug with `slugify`.
- **Equal suggestions of several businesses are not merged.** Each business gets its own answer, and `USE_EXISTING` takes two clicks. Merging can come later if there are many.
- `moderation_events` is not used: it belongs to decisions about a business. `decided_by` on the suggestion is enough here.
- `AdminSuggestionSchema` contains `id`, `kind`, `name`, `comment`, `category`, `created_at` and `business` with only its name. The business can be a draft that was never sent, so there is no link to its page.
- A web address with the slug appears on the public pages, so changing a slug afterwards is not offered.

### 10. Migration

One hand-reviewed migration:

1. `users.is_admin` with its constraint.
2. `businesses.submitted_at`; existing rows with another status than `DRAFT` get `updated_at`. Then the constraint and the partial index.
3. Table `admin_invites` with its indexes.
4. `catalog_suggestions.decided_by`, to `users` with `SET NULL`.

`down` drops them. All admins then lose the right. Entity and contract tests cover the new columns; `AdminInviteRecordSchema` with `token_hash` goes to `schemas/records.ts`.

`UserService.remove` clears `is_admin`, revokes pending invites created by the user, and deletes the invites that name their email or were accepted by them, because the email is personal data.

### 11. Web

**Routes** (all `noindex`):

| Internal path                     | EN   | UA                              |
| --------------------------------- | ---- | ------------------------------- |
| `/admin`                          | same | same                            |
| `/admin/businesses/[business_id]` | same | `/admin/biznesy/[business_id]`  |
| `/admin/suggestions`              | same | `/admin/propozytsii`            |
| `/admin/admins`                   | same | `/admin/administratory`         |
| `/admin/invite/[token]`           | same | `/admin/zaproshennia/[token]`   |

- **Same application**, not a separate one: sign-in, components, translations and the API client are already here. The admin pages are split by route, so visitors do not load their code. The real protection is in the API.
- `/admin` itself is the list of waiting businesses.
- **Access**: `RequireAdmin` wraps `RequireSignIn`, reads `useMeQuery` and shows the "not found" page to anyone else before any admin query starts. The invite page lies outside the layout with `RequireAdmin`.
- **Layout**: the existing `Sidebar` with three items, and a button that opens it below `lg`.
- **List**: rows as links, in a simple list that works at 375 px. `DataTable` from the visits change is not used, because this change must not depend on it.
- **Review page**: sections in the order of the spec. Procedures are grouped by category and group. The location has a link to a map service with the coordinates instead of an embedded map.
- **Decision**: approval with `ConfirmModal`; rejection with `Modal`, `Textarea` and react-hook-form. After `BUSINESS_CHANGED` the details are loaded again, and a typed reason stays in the form.
- **Suggestions**: one list with three buttons per row, each opening a `Modal`. Existing entries are chosen with `Select` and its search. An answer invalidates the list and the catalog.
- **Social links** get `rel="noopener noreferrer nofollow"`, so the address of an admin page does not reach a foreign site.
- **Queries**: `queries/admin.ts` with all admin queries and mutations; `useSubmitBusinessMutation` in `queries/business.ts`. A decision invalidates the list. Accepting an invite invalidates the user, so the header link appears at once.
- **Business home page**: the status `Stepper` becomes an approval block with the missing parts as links, the reason and the button. The texts say "approval", not "review", because reviews are what clients write.
- **New shared component** with tests: `Badge` for statuses. `add-public-marketplace` and the visits change planned the same component; whichever comes first adds it.

## Risks / Trade-offs

- [A typing correction takes a salon out of public lists until an admin reacts] → the page warns before saving. If approvals take too long, show the last approved version meanwhile (section 7).
- [Admins get no message about waiting businesses] → they have to open the panel. A notification belongs to the email feature.
- [Owners get no message about a decision] → the status is on the home page and in the list, and the texts tell them to look there.
- [Phones, web address, procedures and location of an approved business change without a new approval] → this is the chosen trade-off. Hiding a public business from the panel should be the next admin feature; until then `moderate` with `HIDE` needs a developer.
- [Somebody with the link and the invited email registers it before the real person] → the link lives 48 hours, is sent by the admin directly, and the list of admins shows who joined. Verified emails close this gap later.
- [An entry added by mistake cannot be removed in the panel] → the dialog shows both names and the slug before adding; editing the catalog is a separate task.
- [Admin accounts have only a password or provider sign-in] → a second factor is a separate task and worth doing before the team grows.
- [The invite token is part of the address and can appear in logs of the web server] → single use, short life, `no-referrer`, as for employee invites.

## Migration Plan

1. Implement and archive `add-business-management` and `add-procedure-employee-management` first.
2. Run the migration, deploy the API, then the web app.
3. Run the command for the first admin. Until then businesses can be sent for approval and wait.
4. Rollback: deploy the previous version and revert the migration. Statuses stay valid; admins and invites are lost and must be created again.
