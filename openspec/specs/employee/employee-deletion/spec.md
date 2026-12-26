# employee-deletion Specification

## Purpose

Defines how an employee is deleted from a business and what stays afterwards, so that the history of visits and reviews stays complete.

### Story

An owner or manager can delete an employee at any time, unless the employee still has upcoming visits. Those must be moved or cancelled first, because clients expect them.

If the employee never worked with clients, the record is removed completely. If there are appointments or reviews, they are part of the history of clients. The employee is then marked as deleted: they disappear from every list and lose access, while past visits and reviews still show their name.

The account of the person stays in both cases, because it is theirs. They can be added to the business again as a new employee.

The owner cannot be deleted, because a business always has one. Nobody can delete themselves. For a temporary break, an employee can be switched off instead.

Related parts:

- [Employee creation](../employees/spec.md)
- [Employee editing and permissions](../employee-editing/spec.md)
- [Business deletion](../../business/business-deletion/spec.md)

### Technical details

- `History`: at least one appointment in any status, or a review.
- `Removed without history`: the employee with procedure assignments, shifts, weekly hours, time off, invites and the photo.
- `Kept with history`: the employee record, no longer reachable. `deleted_at` is set and `is_active` becomes false.
- `Always ended`: procedure assignments, a pending invite and access to the business.

## Requirements

### Requirement: Delete an employee
The system SHALL let the `OWNER` and `MANAGER` delete an employee. An employee whom no appointment or review refers to MUST be removed completely. The user account linked to the employee MUST stay.

#### Scenario: Employee without history
- **WHEN** a manager deletes an employee without appointments and reviews
- **THEN** the response is 204, no record of the employee remains and their account still works

#### Scenario: Employee role
- **WHEN** an `EMPLOYEE` deletes a colleague
- **THEN** the response is 403 and nothing changes

#### Scenario: Employee of another business
- **WHEN** the employee does not belong to the business in the address
- **THEN** the response is 404

### Requirement: Keep the history of a deleted employee
The system SHALL mark as deleted, instead of remove, an employee whom an appointment or review refers to. These records MUST stay unchanged and still show the name of the employee.

#### Scenario: Employee with a past visit
- **WHEN** a manager deletes an employee who has a completed appointment and no upcoming ones
- **THEN** the response is 204 and the appointment stays with the name of the employee

### Requirement: Upcoming visits block the deletion
The system SHALL refuse to delete an employee who has a scheduled appointment in the future.

#### Scenario: Visit tomorrow
- **WHEN** a manager deletes an employee with a visit scheduled for tomorrow
- **THEN** the response is 409 with code `APPOINTMENTS_IN_THE_WAY`, lists this visit, and nothing changes

### Requirement: Deleted employee is unreachable
The system SHALL treat a deleted employee as not existing in lists, online booking, assignments and every request that addresses them. The person MUST lose access at once, and MAY be added again as a new employee.

#### Scenario: Opened again
- **WHEN** a manager requests, edits or deletes a deleted employee
- **THEN** the response is 404

#### Scenario: Access ends
- **WHEN** a deleted employee with an open session requests the business
- **THEN** the response is 404

#### Scenario: Pending invite
- **WHEN** an employee with a pending invite is deleted
- **THEN** the invite can no longer be accepted

#### Scenario: Comes back
- **WHEN** a person whose record was deleted accepts an invite for a new employee of the same business
- **THEN** they are linked to the new record, and the old one stays deleted

### Requirement: Records that cannot be deleted
The system SHALL refuse to delete the owner of a business and one's own employee record.

#### Scenario: Manager deletes the owner
- **WHEN** a `MANAGER` deletes the owner
- **THEN** the response is 403 and nothing changes

#### Scenario: Own record
- **WHEN** an owner or manager deletes their own record
- **THEN** the response is 409 with code `OWN_RECORD` and nothing changes

### Requirement: Confirm the deletion of an employee
The web app SHALL ask for confirmation before deleting an employee, name them, and say that past visits stay, access ends and deletion cannot be undone.

#### Scenario: Cancel
- **WHEN** the user cancels the confirmation
- **THEN** no request is sent

#### Scenario: Confirm
- **WHEN** the user confirms
- **THEN** the list of employees opens without the deleted one

#### Scenario: Visits in the way of a deletion
- **WHEN** the server answers `APPOINTMENTS_IN_THE_WAY`
- **THEN** the page shows how many visits must be moved or cancelled first and the date of the nearest one, and the employee stays

#### Scenario: Not offered
- **WHEN** the user opens the page of the owner or their own page
- **THEN** there is no delete button
