# business-publication Specification

## Purpose

Defines how the owner of an approved business takes it out of public view and shows it again, and what happens when an admin hides it.

### Story

An admin approves a business. Its public page opens at once, and it appears in the public lists within minutes. The home page of the business then links to its public page.

If the salon closes for a while, the owner hides the business. Its public page is not found from that moment, and it disappears from the public lists within minutes, while everything inside stays. Visits that are already booked are not changed. Later the owner shows it again, and it is public at once, because it was approved before.

There is one exception. If the name, description or main category was changed while the business was hidden, nobody at SalonHub has seen the new text. Showing the business then sends it for approval first.

If something is wrong with a public business, an admin hides it and gives a reason. The owner sees the reason and cannot show the business until an admin has shown it again.

Related parts:

- [Sending a business for approval](../business-submission/spec.md)
- [Business publication status](../business-status/spec.md)
- [Business home page](../business-home/spec.md)
- [Business listing and public visibility](../business-listing/spec.md)
- [Business details](../business-preview/spec.md)
- [Moderation log](../../moderation-event/moderation-events/spec.md)

### Technical details

- `Needed to show again`: the same as for the approval: a location, at least one saved weekday of working hours, at least one active procedure.
- `has_unapproved_changes`: name, description or main category got another value while the business was hidden.
- `published_at`: time of the first approval. Hiding, showing and later approvals do not change it, so it cannot be used to appear as new.
- `Hidden by an admin`: the business is `HIDDEN` and its latest moderation record is `HIDE`.
- `Who`: only the `OWNER`. A `MANAGER` sees the status but cannot change it.

## Requirements

### Requirement: Hide a business
The system SHALL let the owner hide a `PUBLISHED` business. Its public page and new searches MUST no longer show it at once, public lists MUST drop it at their next refresh, and its data and booked visits MUST stay unchanged.

#### Scenario: Hidden by the owner
- **WHEN** the owner hides the business
- **THEN** its public page answers with "not found" and it is absent from every public list after the next refresh of that list

#### Scenario: Booked visits
- **WHEN** a business with a visit tomorrow is hidden
- **THEN** the visit stays scheduled

### Requirement: Show a business again
The system SHALL let the owner show a complete business that they have hidden. It MUST be public at once when its approved name, description and main category are unchanged.

#### Scenario: Unchanged
- **WHEN** the owner hides a business and shows it again a month later
- **THEN** its status is `PUBLISHED`, clients find it, and it does not move to the top of "New on SalonHub"

#### Scenario: Something is missing
- **WHEN** the owner deleted the last active procedure while the business was hidden and shows it
- **THEN** the response is 422 with code `NOT_READY_FOR_REVIEW`, names the procedure, and the status does not change

#### Scenario: Draft
- **WHEN** the owner tries to show a `DRAFT` business
- **THEN** the response is 409 with code `ILLEGAL_STATUS_TRANSITION`

### Requirement: Changed while hidden
The system SHALL send a hidden business for approval, instead of making it public, when its name, description or main category was changed while it was hidden.

#### Scenario: New name
- **WHEN** the owner hides the business, changes its name and shows it
- **THEN** its status is `PENDING_REVIEW` and it is not public before an admin approves it

#### Scenario: Only a phone
- **WHEN** only a phone was changed while the business was hidden
- **THEN** showing it makes it public at once

### Requirement: Hidden by an admin
The system SHALL refuse to show a business that an admin has hidden, until an admin shows it again. The owner and managers MUST see the reason the admin gave.

#### Scenario: Owner tries to show it
- **WHEN** an admin has hidden the business and the owner shows it
- **THEN** the response is 409 with code `HIDDEN_BY_ADMIN` and the business stays hidden

#### Scenario: Shown again by an admin
- **WHEN** an admin shows the business again and the owner later hides and shows it
- **THEN** both succeed

### Requirement: Only the owner hides and shows
The system SHALL answer 403 when a `MANAGER` or `EMPLOYEE` hides or shows the business, and 404 to anyone who does not work there.

#### Scenario: Manager
- **WHEN** a `MANAGER` hides the business
- **THEN** the response is 403 and the status does not change

#### Scenario: Stranger
- **WHEN** a signed-in user who does not work in the business hides it
- **THEN** the response is 404

### Requirement: Visibility on the business home page
The web app SHALL show on the business home page whether the business is public, with a link to its public page, and to the owner the action that fits the status. Hiding MUST be confirmed first.

#### Scenario: Approved
- **WHEN** the owner opens an approved business
- **THEN** the page links to its public page and offers to hide it

#### Scenario: Hide
- **WHEN** the owner chooses to hide the business and confirms
- **THEN** the page shows it as hidden and offers to show it again

#### Scenario: Needs approval
- **WHEN** the name was changed while the business was hidden
- **THEN** the page says that showing it sends it for approval first

#### Scenario: Hidden by an admin
- **WHEN** the owner opens a business that an admin has hidden
- **THEN** the reason is shown and showing it is not offered

#### Scenario: Manager
- **WHEN** a `MANAGER` opens the page
- **THEN** the status is shown without actions to hide or show

#### Scenario: Request fails
- **WHEN** hiding fails
- **THEN** an error is shown and the status stays as it was
