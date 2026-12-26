# Proposal

## Why

Anyone can create a business, and nobody at SalonHub looks at it before clients do. The statuses, the check for completeness and the log of decisions exist in the backend, but there is no admin who could decide and no way for an owner to ask for a decision.

There is no reference for these pages. They are built from the existing SalonHub components.

## What Changes

**Admins**

- **First admin**: a command on the server creates an invite link for an email. The person opens it, signs in and becomes an admin. The command also helps when no admin is left.
- **More admins**: an admin invites others from the panel with the same kind of link. The link works once, for 48 hours, and only for an account with the invited email.
- **Removing**: an admin can remove another admin. Access ends at their next request.

**Admin panel**

- **Waiting businesses**: a list of businesses that wait for approval, the longest waiting first.
- **Business page**: business info, location, working hours, procedures, employees and earlier decisions.
- **Decision**: approve, or reject with a reason that the owner sees.

**Suggestions for the catalog**

- **Waiting suggestions**: a list of the categories and groups that businesses have suggested, the oldest first.
- **Answer**: add the entry for everyone with a name in both languages, point to an entry that already fits, or reject with a reason. The business sees the answer.

**Private data.** An admin sees what is needed to judge a business and nothing more:

- **Shown**: all business info including its public phones and social links, procedures with prices, names, positions and roles of the employees, and the name of the owner.
- **Never sent to the panel**: phones and emails of employees, email and phone of the owner, birthdays, start dates, invites, clients, visits, notes and anything about sign-in.

**Owners**

- **Creation**: the page explains that SalonHub checks a business before clients see it.
- **Sending for approval**: the home page of the business shows what is missing. When nothing is, the owner sends the business for approval.
- **Status**: the home page shows waiting, approved, or rejected with the reason. A rejected business can be corrected and sent again.
- **Changes after approval**: changing the name, description or main category of a public business sends it back for approval. It is not public until an admin approves it again, and the page warns before saving. All other changes are public at once.

**Public lists** contain only approved businesses. The rule exists already; it now also covers a business that waits for approval again. The public pages themselves come with `add-public-marketplace`.

Not in scope, each a separate task: hiding a public business from the panel, a list of all businesses, moderation of reviews, editing the catalog in any other way than by answering suggestions, editing cities, different kinds of admins, email to owners and admins, showing what changed since the last approval, two-factor sign-in.

**Depends on** `add-business-management` and `add-procedure-employee-management`, which must be implemented and archived first, in this order. `add-public-marketplace` comes after this change. Its plan is updated so that it no longer publishes without approval.

## Capabilities

### New Capabilities

- `admin/admins`: who is an admin, access to the panel, the list of admins and removing one.
- `admin/admin-invites`: the first admin, inviting others and accepting an invite.
- `admin/business-queue`: the list of businesses that wait for approval.
- `admin/business-review`: the page of one business, which data it contains, and the decision.
- `admin/suggestion-review`: answering suggestions for categories and groups.
- `business/business-submission`: how an owner sends a business for approval and follows its status.

### Modified Capabilities

- `business/business-status`: a public business can go back to waiting; approval needs a complete business.
- `business/business-editing`: which changes need a new approval.
- `business/business-listing`: a waiting business is not public.
- `business/businesses`: the creation page explains the approval.
- `moderation-event/moderation-events`: only admins decide, and what an owner sees of a decision.
- `user/user-preview`: a user sees whether they are an admin.
- `user/user-deletion`: what happens when an admin deletes their account.

## Impact

- **Shared**: admin contracts, `is_admin` on the user, more details for owners, status rules, admin queries, a `Badge` component.
- **API**: an admin module with a guard; a command for the first admin; `BusinessService` and `UserService`; one migration on `users`, `businesses` and `catalog_suggestions` with a new table `admin_invites`.
- **Web**: five admin pages with localized routes, a header link for admins, the approval block on the business home page, a warning on the info page, EN and UA messages.
- **Dependencies**: none.
- **Docs**: `docs/data-model.md`, and a new `docs/admin.md` about creating the first admin.
- **Other plans**: `add-public-marketplace`.
