# business-submission Specification

## Purpose

Defines how an owner sends a business for approval by SalonHub and follows what happens with it.

### Story

A new business is a draft that only its team can see. Its home page explains that SalonHub checks each business before clients see it, and lists what is still missing: a location, working hours and at least one active procedure. When everything is there, the owner sends the business for approval.

While it waits, the page says so and since when. The owner can go on editing.

When an admin approves, the business is public, and the page links to its public page. When an admin rejects, it shows the reason. The owner corrects the business and sends it again, as often as needed.

SalonHub cannot send email yet, so the owner learns about the decision on this page and in the list of their businesses.

Related parts:

- [Business publication status](../business-status/spec.md)
- [Hiding and showing a business](../business-publication/spec.md)
- [Business home page](../business-home/spec.md)
- [Business editing](../business-editing/spec.md)
- [Reviewing a business](../../admin/business-review/spec.md)

### Technical details

- `Needed`: a location, at least one saved weekday of working hours, at least one active procedure.
- `submitted_at`: when the business last began to wait.
- `Latest decision`: action, reason and time. The admin's name is not shown.
- `Who`: only the `OWNER` sends. A `MANAGER` or `EMPLOYEE` sees the status.

## Requirements

### Requirement: Send for approval
The system SHALL let the owner send a complete `DRAFT` or `REJECTED` business for approval. It MUST then wait until an admin decides.

#### Scenario: Complete draft
- **WHEN** the owner sends a complete `DRAFT` business
- **THEN** its status is `PENDING_REVIEW` and it is in the list of the admins

#### Scenario: Something is missing
- **WHEN** the business has no working hours and no active procedure
- **THEN** the response is 422 with code `NOT_READY_FOR_REVIEW`, names both, and the status does not change

#### Scenario: Sent again
- **WHEN** the owner sends a `REJECTED` business after correcting it
- **THEN** its status is `PENDING_REVIEW`

#### Scenario: Already waiting
- **WHEN** the owner sends a business that already waits
- **THEN** the response is 409 with code `ILLEGAL_STATUS_TRANSITION`

### Requirement: Only the owner sends
The system SHALL answer 403 when a `MANAGER` or `EMPLOYEE` sends the business for approval, and 404 to anyone who does not work there.

#### Scenario: Manager
- **WHEN** a `MANAGER` sends the business
- **THEN** the response is 403 and the status does not change

#### Scenario: Stranger
- **WHEN** a signed-in user who does not work in the business sends it
- **THEN** the response is 404

### Requirement: Approval on the business home page
The web app SHALL show on the business home page where the approval stands, what is missing with links to the sections, the reason of a rejection, and to the owner the action that fits the status.

#### Scenario: Not ready
- **WHEN** the owner opens a draft without a procedure
- **THEN** the missing procedure is named with a link to the procedures, and sending is not available

#### Scenario: Send
- **WHEN** the owner of a complete draft sends it
- **THEN** the page shows that it waits for approval and since when

#### Scenario: Approved
- **WHEN** an admin has approved the business and the owner opens the page
- **THEN** it is shown as approved

#### Scenario: Rejected
- **WHEN** an admin has rejected the business
- **THEN** the reason is shown and sending it again is offered

#### Scenario: Manager
- **WHEN** a `MANAGER` opens the page of a rejected business
- **THEN** the status and the reason are shown without the button to send

#### Scenario: Request fails
- **WHEN** sending fails
- **THEN** an error is shown and the status stays as it was

### Requirement: Approval status in the list of own businesses
The web app SHALL show for each business in the user's list whether it is a draft, waits for approval, is approved, rejected or hidden.

#### Scenario: Three businesses
- **WHEN** the user has a draft, a waiting and a rejected business
- **THEN** each has its own status text, which does not depend on color alone
