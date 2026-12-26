# business-deletion Specification

## Purpose

Defines how an owner deletes a business and what stays afterwards, so it disappears for everyone without breaking the history of clients.

### Story

The owner can delete a business at any time from its home page, after confirming it. From that moment nobody can find, open or book it, and its web address is free for a new business.

If nothing has happened in the business yet, it is removed completely. If it has appointments, reviews or moderation records, those are part of other people's history. The business is then marked as deleted and hidden, and its records stay.

Visits that have not started yet are cancelled, because the business can no longer receive clients. Clients are not told automatically: there is no message for them yet. The confirmation warns the owner about both.

Deleting cannot be undone by the owner.

Related parts:

- [Business home page](../business-home/spec.md)
- [Business listing](../business-listing/spec.md)
- [Employee editing and permissions](../../employee/employee-editing/spec.md)
- [Appointment status changes](../../appointment/appointment-status-changes/spec.md)
- [User deletion](../../user/user-deletion/spec.md)

### Technical details

- `History`: at least one appointment in any status, review or moderation record.
- `Removed without history`: the business with its location, working hours, staff, procedures, clients, settings, favorites and images.
- `Kept with history`: the same records, but no longer reachable. The status becomes `HIDDEN` and `deleted_at` is set.
- `Always ended`: upcoming visits and their pending reminders, and pending employee invites.

## Requirements

### Requirement: Delete a business
The system SHALL let only the owner delete a business, in any status. A business that no appointment, review or moderation record refers to MUST be removed completely.

#### Scenario: Business without history
- **WHEN** the owner deletes a business without history
- **THEN** the response is 204 and no record of the business remains

#### Scenario: Manager
- **WHEN** a `MANAGER` deletes the business
- **THEN** the response is 403 and nothing changes

#### Scenario: Someone else's business
- **WHEN** a user deletes a business they do not work in
- **THEN** the response is 404 and nothing changes

#### Scenario: Other businesses of the owner
- **WHEN** the owner of two businesses deletes one
- **THEN** the other one is unchanged

### Requirement: Keep the history of a deleted business
The system SHALL mark as deleted, instead of remove, a business that an appointment, review or moderation record refers to. Those records MUST stay unchanged, except for visits that are cancelled.

#### Scenario: Business with a past visit
- **WHEN** the owner deletes a business that has a completed appointment
- **THEN** the response is 204 and the appointment stays with its price and time

### Requirement: Deleted business is unreachable
The system SHALL treat a deleted business as not existing in the owner's list, public search, favorites and every request that addresses it. It MUST NOT become public again.

#### Scenario: Owner opens it again
- **WHEN** the owner requests a business they have deleted
- **THEN** the response is 404

#### Scenario: Deleted twice
- **WHEN** the owner deletes the same business again
- **THEN** the response is 404

#### Scenario: Moderation
- **WHEN** an admin tries to unhide a deleted business
- **THEN** the action is refused

### Requirement: Cancel upcoming visits
The system SHALL cancel every scheduled appointment of a deleted business that has not started, together with its pending reminders, and revoke pending employee invites.

#### Scenario: Visit tomorrow
- **WHEN** a business with a visit scheduled for tomorrow is deleted
- **THEN** the visit is `CANCELLED` and its pending reminders are not sent

#### Scenario: Visit already started
- **WHEN** a scheduled visit started an hour ago
- **THEN** its status does not change

### Requirement: Confirm the deletion
The web app SHALL ask for confirmation before deleting, name the business, and warn that upcoming visits will be cancelled without informing clients and that deletion cannot be undone. Afterwards it MUST open the list of businesses.

#### Scenario: Cancel
- **WHEN** the owner cancels the confirmation
- **THEN** no request is sent

#### Scenario: Confirm
- **WHEN** the owner confirms
- **THEN** the list of businesses opens without the deleted one

#### Scenario: Failure
- **WHEN** the request fails
- **THEN** an error is shown and the business stays open
