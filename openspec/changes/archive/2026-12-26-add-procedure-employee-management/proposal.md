# Proposal

## Why

A salon cannot say what it offers or who works there: SalonHub has tables and contracts for procedures and employees, but no endpoints and no screens. Schedules, booking and publication all need both.

The screens follow the MAKEUP Hub pages `/profile/procedures` and `/profile/employees` as the reference. The way a procedure is named is simpler on purpose.

## What Changes

**Procedures**

- **Create, edit, list, delete**: a procedure has a category and group chosen from fixed lists, a name typed as plain text, duration, pause afterwards, price, online booking and the employees who perform it.
- **Fixed lists**: categories and groups are seeded by the backend. This change adds the groups for all 11 categories. Every category has a group "Other" for what fits nowhere else. Businesses cannot add their own.
- **Suggestions**: an owner or manager can suggest a missing category or group and sees the answer on the procedures page. Admins answer in the admin panel, which is part of `add-admin-panel`.
- **No approval**: a new procedure is active at once. The business can switch it off and on.
- **BREAKING** (contracts and database, not used by any client yet): procedure templates are removed. `template_id` disappears, `custom_name` becomes the required `name`, and the status `PENDING` no longer exists.

**Employees**

- **Create, edit, list, delete**: personal and contact data, position, role, online booking, assigned procedures and weekly working hours, on one page with three tabs.
- **Active or inactive**: a person can be switched off for a while and on again. An inactive employee has no access and cannot be booked.
- **Invites**: an owner or manager creates an invite link and sends it themselves. The person opens it, signs in and is linked to the employee record.
- **Businesses I work in**: invited people see these businesses next to their own, and the pages offer only what their role allows.

**Deletion of both** is a soft delete. A record without history is removed. One with appointments or reviews is marked as deleted and disappears everywhere, while its history stays. An employee with upcoming visits cannot be deleted until these are moved or cancelled.

Differences from the reference, on purpose:

- The name is typed, not picked. A group can be suggested but not created directly, so the list stays the same for everyone.
- SalonHub does not send the invite by email, because the API cannot send email yet.
- There is no profile photo, because there is no image upload yet.

Not in scope, each a separate task: generating shifts and the calendar, time off, personal prices and durations per employee, photos, sending email, transferring ownership, restoring deleted records, answering suggestions (in `add-admin-panel`), editing the catalog, the public business page and booking.

**Depends on** the change `add-business-management`, which must be implemented and archived first. It brings the business pages, access checks, catalog endpoint, 11 categories and several components used here.

## Capabilities

### New Capabilities

- `catalog-suggestion/catalog-suggestions`: suggesting a category or group and seeing the answer.
- `employee/employee-deletion`: deleting an employee and what stays afterwards.

### Modified Capabilities

- `procedure/procedures`: a typed name with a category and group; no templates, no approval; creating through the API and a page.
- `procedure/procedure-editing`: who may edit, switching on and off, the edit page.
- `procedure/procedure-listing`: the staff list and its page.
- `procedure/procedure-deletion`: deleting is always possible; a procedure with appointments is marked as deleted.
- `procedure-group/procedure-groups`: the starter list of groups, with "Other" in every category.
- `procedure-template/procedure-templates`: removed completely.
- `category/category-listing`: the tree has two levels instead of three.
- `employee/employees`: the active flag; creating through the API and a page.
- `employee/employee-editing`: who may change whom, active and inactive, the edit page.
- `employee/employee-listing`: the staff list and its page; inactive people are not offered to clients.
- `employee-invite/employee-invites`: the invite link, its page and its limits.
- `employee-procedure/employee-procedures`: choosing the whole set of procedures or performers.
- `shift-template/shift-templates`: saving the weekly hours of an employee.
- `business/business-listing`: businesses the user works in.
- `business/business-editing`: pages follow the role of the user.

## Impact

- **Shared**: procedure, employee, catalog and business contracts; procedure, employee and suggestion queries; new `Tabs`, `Switch` and `DurationInput` components.
- **API**: procedure, employee, invite and suggestion controllers; `ProcedureService`, `EmployeeService`, `BusinessAccessService`, `NotificationService` and the seed; one migration on the catalog, procedure and employee tables, with a new table `catalog_suggestions`.
- **Web**: seven pages with localized routes, two cards on the business home page, a new section in the list of businesses, EN and UA messages.
- **Dependencies**: none.
- **Docs**: `docs/data-model.md`.
