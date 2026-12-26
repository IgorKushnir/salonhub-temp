# Proposal

## Why

After the changes for businesses, procedures and employees, a salon can describe what it does but cannot run its day: there is no way to record a visit or keep a list of clients. SalonHub has tables and contracts for both, but no endpoints and no screens.

The screens follow the MAKEUP Hub pages `/profile/appointments`, `/profile/clients` and `/profile/business/appointment-settings` as the reference.

## What Changes

**Appointments** (called "visits" on the pages)

- **Create**: staff record a visit with a client, employee, procedure, date, time and a comment for the team. The client is chosen from the list or typed in.
- **Time**: any time of the day in steps of 15 minutes, except when the employee is busy with another visit. Times outside the business hours are marked, not forbidden.
- **List**: a table with client, procedure, employee, date, price and status. Filters by period, procedures, employees and status; sorting by client, date and price.
- **Edit**: everything about a scheduled visit can be changed, including its client.
- **Finish**: complete, mark as a no-show or cancel. Visits are never deleted; cancelling is what "delete" means here.
- **Roles**: owners and managers work with all visits, employees only with their own.

**Clients**

- **Create, edit, list, delete**: first and last name, phone, email and a private note. The list has a search by name, phone or email and shows the latest visit.
- **Client page**: contacts, numbers of visits, upcoming and past visits, and the note.
- **Delete**: a client without visits is removed. One with visits loses all personal data and disappears from the list, while the visits stay.
- **BREAKING** (contracts and database, not used by any client yet): `name` is replaced by `first_name` and an optional `last_name`.

**Booking settings**

- A page to choose how soon before the start and how far ahead clients may book online. The rules exist already. They will take effect when clients can book.

Differences from the reference, on purpose:

- A visit has no short number, because records have no numbers in SalonHub.
- "Up to 2 months" is added to the settings, because 60 days is the SalonHub default.
- Past visits can be recorded too, for walk-ins that were not written down in time.
- The pages are opened from cards on the business home page, like the other sections. There is no side menu.

Not in scope, each a separate task: booking by clients, the calendar view, shifts and time off, messages to clients about changed or cancelled visits, personal prices, several procedures in one visit, payments, import and export of clients, merging duplicate clients.

**Depends on** `add-business-management` and `add-procedure-employee-management`, which must be implemented and archived first, in this order.

## Capabilities

### New Capabilities

- `appointment/appointment-listing`: the list of visits with filters and sorting, and who sees which.
- `appointment/appointment-editing`: opening and changing a visit.
- `client/client-listing`: the list of clients with search.
- `client/client-editing`: changing the data of a client.
- `business/booking-settings`: the page with the limits of online booking.

### Modified Capabilities

- `appointment/appointments`: creating a visit through the API and a form; which times are free; the team comment.
- `appointment/appointment-status-changes`: finishing and cancelling through the API and the pages.
- `client/clients`: first and last name; creating through the API and a page.
- `client/client-preview`: the client page; notes only for owners and managers.
- `client/client-deletion`: a client with visits is always anonymized; upcoming visits block it.

## Impact

- **Shared**: appointment and client contracts; a rule for free times; appointment and client queries; new `DataTable`, `Badge`, `Avatar` and `Combobox` components; success colors in the tokens.
- **API**: appointment and client controllers; a new `AppointmentService`; `ClientService`; one migration on `clients`.
- **Web**: six pages with localized routes, a visit dialog, three cards on the business home page, EN and UA messages.
- **Dependencies**: none.
- **Docs**: `docs/data-model.md`.
