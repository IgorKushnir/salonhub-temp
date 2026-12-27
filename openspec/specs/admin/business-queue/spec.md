# business-queue Specification

## Purpose

Defines the list of businesses that wait for approval, which is the start page of the admin panel.

### Story

An admin opens the panel and sees the businesses that wait for a decision. The one that has waited longest is at the top, so nobody is forgotten. Each row tells enough to recognize the business, and whether it is new or was approved before and has changed. A click opens the whole business.

When a business is decided, it leaves the list.

Related parts:

- [Reviewing a business](../business-review/spec.md)
- [Sending a business for approval](../../business/business-submission/spec.md)
- [Business publication status](../../business/business-status/spec.md)

### Technical details

- `Row`: name, type, main category, city, time of sending, and a mark for a business that was approved before.
- `submitted_at`: when the business last began to wait. Editing a waiting business does not change it.
- `page, page_size`: pagination, page size capped at 50.

## Requirements

### Requirement: List of waiting businesses
The system SHALL give admins the businesses with status `PENDING_REVIEW`, the longest waiting first, with pagination. Businesses in any other status and deleted ones MUST NOT appear.

#### Scenario: Order
- **WHEN** one business was sent yesterday and another today
- **THEN** the one from yesterday comes first

#### Scenario: Edited while waiting
- **WHEN** the owner of the first business changes its description
- **THEN** it keeps its place

#### Scenario: Draft
- **WHEN** a business is a `DRAFT`
- **THEN** it is not in the list

#### Scenario: Private data
- **WHEN** the list is returned
- **THEN** no item contains the owner, phones or emails

### Requirement: Waiting businesses page
The web app SHALL show the list as the start page of the panel, with the total number, and link each business to its page.

#### Scenario: Approved before
- **WHEN** a business waits because its owner changed the name after an approval
- **THEN** its row is marked as changed after approval

#### Scenario: Nothing to do
- **WHEN** no business waits
- **THEN** the page says so

#### Scenario: After a decision
- **WHEN** the admin has approved a business and returns to the list
- **THEN** the business is no longer there and the total is smaller by one

#### Scenario: Loading fails
- **WHEN** the list cannot be loaded
- **THEN** an error with a way to try again is shown
