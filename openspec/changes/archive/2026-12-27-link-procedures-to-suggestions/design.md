# Design

## Context

See proposal.md for the motivation. What shapes the approach:

- `procedures.group_id` is required. Public pages, search and staff lists all rely on it. The trigger `tr_procedures_search_update` refreshes the search when it changes.
- Every category has a group with the slug `other`, also one that an admin has just added (`AdminSuggestionService.addCategory`).
- `AdminSuggestionService.decide` locks only the suggestion. Changes of procedures lock the business first, through `BusinessAccessService.enter`.
- Everyone who works in a business reads the procedures, but only `OWNER` and `MANAGER` may read suggestions.

## Goals / Non-Goals

**Goals:**

- A procedure always has a real group. Code that reads procedures for clients does not change.
- An answer and the moves it causes are saved together or not at all.

**Non-Goals:**

- A new procedure status or draft.
- A history of moves.

## Decisions

### 1. A link next to the real group

`procedures.suggestion_id`: nullable `uuid`, indexed, foreign key to `catalog_suggestions` with `ON DELETE SET NULL`. `group_id` stays required.

The link means "waiting or rejected":

- `PENDING`: the procedure is in "Other" and will move.
- `REJECTED`: it stays in "Other". The link is kept so that the reason can be shown.
- `APPROVED`: never linked. The answer moves the procedure and clears the link.

Alternatives:

- **A nullable `group_id`**: every query, the search and public pages would need a case for "no group".
- **An inactive row in the catalog for each suggestion**: rejected in `add-procedure-employee-management`, because it needs translations and a slug, and a forgotten filter would show it to everyone.
- **A draft status**: the procedure could not be booked until an admin answers.

### 2. The closest category is stored with the suggestion

`catalog_suggestions.nearest_category_id`: nullable, foreign key to `categories` with `ON DELETE RESTRICT`, and the check `ck_catalog_suggestions_nearest`: `"nearest_category_id" IS NULL OR "kind" = 'CATEGORY'`.

It is required by the contract for `CATEGORY` and refused for `GROUP`. The column stays nullable, because older suggestions do not have it. The form does not offer those older ones.

It belongs to the suggestion and not to each procedure, so a second procedure can choose the same suggestion without asking again. A separate name keeps the meaning of `category_id`, the parent of a group, and of the existing check and unique index.

### 3. The server finds the group

`CreateProcedureSchema` requires exactly one of `group_id` and `suggestion_id`. `UpdateProcedureSchema` allows at most one. Neither accepts `null`.

One function resolves a suggestion of this business to a group and a link:

| Suggestion | `group_id` | `suggestion_id` |
| --- | --- | --- |
| `PENDING` or `REJECTED` group | `other` of `category_id` | kept |
| `PENDING` or `REJECTED` category | `other` of `nearest_category_id` | kept |
| `APPROVED` group | `result_group_id` | `null` |
| `APPROVED` category | `other` of `result_category_id` | `null` |

- This also covers an answer given while the form was open: the save succeeds either way. After a rejection the procedure still shows the reason.
- An unknown suggestion, one of another business, or a category without `nearest_category_id` gives 422 `SUGGESTION_NOT_AVAILABLE`.
- The group must be available as for any other choice, otherwise 422 `GROUP_NOT_AVAILABLE`. An edit that keeps the current group is accepted, as today.
- Sending `group_id`, even the current one, clears the link. This is how an owner keeps "Other" after a rejection. An edit with neither field changes neither.

Alternative: the client sends both the group and the suggestion. Then the server would have to check that they fit, and a stale page could send a wrong pair.

### 4. An answer moves procedures in the same transaction

After `add` or `findExisting`, `decide` sets `group_id` to the result and `suggestion_id` to `null` for every procedure with this link, whatever its status and also when deleted. A rejection changes no procedure.

For a category result it uses the `other` group of that category. If an existing category has no active `other`, the answer is refused with 422 `RESULT_NOT_AVAILABLE`.

**Lock order: business, suggestion, procedures.** `decide` reads the `business_id` of the suggestion, locks the business with `BusinessAccessService.lock` and only then locks and reads the suggestion again. Without this, an edit that holds a procedure and waits for the suggestion could block an answer that holds the suggestion and waits for the procedure. It also means that a save happens entirely before an answer, and is moved, or entirely after it, and sees the result. A missing or deleted business still gives 404 for the suggestion.

The database cannot express "an approved suggestion has no links" in a check, because it spans two tables. The business lock guarantees it: all writers of the link take it.

### 5. What the staff see

`StaffProcedureSchema` gets `suggestion`: `null` or `id`, `kind`, `name`, `status` and `reason`. `ProcedureService` fills it for `OWNER` and `MANAGER` only; an `EMPLOYEE` always gets `null`. `CatalogSuggestionSchema` and `AdminSuggestionSchema` get `nearest_category`. `PublicProcedureSchema` does not change.

### 6. The form

`ProcedureFormSchema` gets `suggestion_id`, empty when a real group is chosen, and sends one of the two fields.

- The group field lists the waiting groups of the chosen category after the real ones. The category field does the same with waiting categories. Both come from `useCatalogSuggestionsQuery`, which the procedures page already uses.
- With a waiting category the group field is disabled and says that "Other" is used until the answer.
- `SuggestionDialog` returns the created suggestion, and the form chooses it. The dialog is still outside the form, so nothing else changes.
- If the suggestions cannot be loaded, the form works with the real groups. A link that the procedure already has comes with the procedure and stays chosen.
- A rejected suggestion is not an option. The form shows "Other" as chosen and the reason above the fields. Saving sends `group_id` and so ends the notice.
- An answer changes procedures outside the app of the owner, so the form of an open page may be stale. Decision 3 makes this harmless.

## Risks / Trade-offs

- [A procedure in the closest category is in the search under a category that fits only roughly] → The business chooses that category itself, and the page says where clients see it.
- [An admin points to a wrong entry and many procedures move] → Only procedures of the one business that made the suggestion are linked. The owner can choose another group at any time.
- [An answer waits while the same business is being edited] → These transactions are short.
- [An owner does not notice that a procedure was moved] → The section with answers on the procedures page says where the entry is. Notifications are a separate task.

## Migration Plan

1. Add both columns, the foreign keys, the check and the index. No data changes: old suggestions stay unlinked and are answered as before.
2. Deploy the API and the web app together, because suggesting a category now needs the closest one.
3. Rollback: `down` drops the columns. Procedures stay in "Other" or where they were moved; only the links are lost.
