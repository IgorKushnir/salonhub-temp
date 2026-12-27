# business-review Specification

## Purpose

Defines the page where an admin examines one business and approves or rejects it, and which personal data must not reach that page.

### Story

The admin opens a waiting business and reads everything clients would see, and a little more: all procedures and all employees, also those that are switched off or cannot be booked. Earlier decisions with their reasons are at the end, so a second look starts where the first one stopped.

The admin then approves, and the business is public at once. Or they reject it and write what has to change; the owner reads this text.

The owner may still edit while the business waits. If the business was changed after the admin opened it, the decision is refused and the page loads the new version, so nobody approves a text they have not seen.

An admin judges a business, not the private life of the people in it. Personal contacts are therefore not hidden on the page but never sent to it. If the admin needs to reach the business, its public phones are there.

Related parts:

- [Businesses waiting for approval](../business-queue/spec.md)
- [Moderation log](../../moderation-event/moderation-events/spec.md)
- [Sending a business for approval](../../business/business-submission/spec.md)

### Technical details

Shown:

- `Business`: name, web address, type, main category, description, public phones, social links, currency, time zone, status, time of sending.
- `Location`: address, city, district, directions note and the point on a map.
- `Working hours`: all seven days.
- `Procedures`: category, group, name, duration, price, active or not, bookable online or not, and who performs them.
- `Employees`: first and last name, position, role, active or not, bookable or not.
- `Owner`: first and last name of the account.
- `Decisions`: action, reason, time, and the name of the admin.

Never sent:

- `Employees`: phone, email, start date, account, invites, weekly hours.
- `Owner`: email, phone, birthday, avatar, language, account id.
- `Operation of the business`: clients, notes, visits, income, reminders, booking settings.
- `Sign-in`: passwords, codes, sessions, connected providers.

## Requirements

### Requirement: Business details for admins
The system SHALL give admins the details of any business that has been sent for approval at least once and is not deleted, including inactive procedures and employees.

#### Scenario: Waiting business
- **WHEN** an admin requests a waiting business
- **THEN** its info, location, working hours, procedures, employees and earlier decisions are returned

#### Scenario: Switched-off records
- **WHEN** the business has an inactive procedure and an employee who cannot be booked
- **THEN** both are returned and marked

#### Scenario: Deleted records
- **WHEN** a procedure or an employee was deleted
- **THEN** it is not returned

#### Scenario: Never sent for approval
- **WHEN** an admin requests a business that is still a first draft
- **THEN** the response is 404

### Requirement: Personal data stays private
The system MUST NOT send admins personal contacts or other private data of the owner, employees or clients of a business.

#### Scenario: Employee contacts
- **WHEN** an employee has a phone, an email and a start date
- **THEN** none of them is in the response

#### Scenario: Owner account
- **WHEN** the details of a business are returned
- **THEN** the owner is only a first and last name

#### Scenario: Clients
- **WHEN** the business has clients and visits
- **THEN** the response contains neither, nor their numbers

### Requirement: Decide about a business
The system SHALL let an admin approve or reject a waiting business. A rejection MUST have a reason. Approval MUST make the business public at once.

#### Scenario: Approve
- **WHEN** an admin approves a complete waiting business
- **THEN** its status is `PUBLISHED` and the decision is in the log

#### Scenario: Reject
- **WHEN** an admin rejects it with a reason
- **THEN** its status is `REJECTED` and the owner can read the reason

#### Scenario: No reason
- **WHEN** an admin rejects without a reason, or with only spaces
- **THEN** validation fails and the status does not change

#### Scenario: Incomplete by now
- **WHEN** the owner has deleted the only procedure while waiting and an admin approves
- **THEN** the response is 422 with code `NOT_READY_FOR_REVIEW`, names what is missing, and the business keeps waiting

#### Scenario: Two admins
- **WHEN** two admins decide about the same business simultaneously
- **THEN** one decision is stored and the other gets 409

### Requirement: Decide about the version that was seen
The system SHALL refuse a decision when the info of the business was changed after the admin loaded it.

#### Scenario: Changed in the meantime
- **WHEN** the owner changes the description after the admin has opened the business, and the admin approves
- **THEN** the response is 409 with code `BUSINESS_CHANGED` and the business keeps waiting

### Requirement: Business review page
The web app SHALL show the details in sections, with prices, durations and names in the language of the page, and offer the decision only while the business waits. Both decisions MUST be confirmed.

#### Scenario: Approve on the page
- **WHEN** the admin approves and confirms
- **THEN** the page confirms it, shows the new status and links back to the list

#### Scenario: Reject on the page
- **WHEN** the admin chooses to reject
- **THEN** a field for the reason opens, with a note that the owner will read it, and nothing is sent while it is empty

#### Scenario: New version
- **WHEN** the server answers `BUSINESS_CHANGED`
- **THEN** the page says that the business was changed and shows the new version

#### Scenario: Already decided
- **WHEN** the admin opens a business that is already public
- **THEN** its details and decisions are shown without the buttons to decide

#### Scenario: Unknown business
- **WHEN** the business does not exist or was never sent for approval
- **THEN** the page says that it was not found and links to the list

#### Scenario: Links given by the owner
- **WHEN** the admin opens a social link of the business
- **THEN** it opens in a new tab without passing the address of the admin page
