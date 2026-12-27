# Proposal

## Why

When a category or group is missing, an owner suggests it, saves the procedure in "Other", and must come back after the answer to move it by hand. SalonHub cannot move it, because nothing connects a suggestion to the procedures it was made for.

## What Changes

- **Choose what was suggested**: after sending a suggestion, it is chosen in the procedure form at once, marked as waiting for approval. Other procedures of the same business can choose it too.
- **No waiting**: the procedure is saved in the real group "Other" and works at once, including online booking. Clients see it under "Other" until the answer.
- **Moved automatically**: when an admin adds the suggestion or points to an existing entry, all linked procedures move there. For a category they move to its group "Other".
- **Rejected**: the procedures stay in "Other". The owner sees the reason on the procedure and can choose another group.
- **The owner's choice wins**: choosing a real group removes the link, so a later answer does not move the procedure.
- **Closest category**: a suggested category has no place in the catalog yet, so the business names the closest existing one. The admin sees it too. **BREAKING** for `POST /catalog-suggestions`: it is required for a category. Only our web app uses this endpoint.

Not in scope, each a separate task: notifying the business about an answer, suggesting while creating a business, suggesting a group inside a category that itself still waits, linking procedures saved before this change, and withdrawing a suggestion.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `catalog-suggestion/catalog-suggestions`: the closest category, choosing a waiting suggestion, and what the answers say.
- `admin/suggestion-review`: an answer moves the linked procedures; the admin sees the closest category.
- `procedure/procedures`: a new procedure has a group or a waiting suggestion.
- `procedure/procedure-editing`: changing or removing the link, and a rejected suggestion on the edit page.
- `procedure/procedure-listing`: a mark for a waiting or rejected suggestion.

## Impact

- **Database**: one reversible migration with a column on `procedures` and one on `catalog_suggestions`. Existing rows stay valid.
- **API**: `POST` and `PATCH` of procedures accept `suggestion_id` instead of `group_id`; staff responses contain the linked suggestion; answering a suggestion also changes procedures.
- **Web**: the procedure form, the suggestion dialog, the procedures page and the admin suggestions page, with texts in both languages.
- **Not affected**: catalog, public pages, search and booking, because every procedure still has a real group.
