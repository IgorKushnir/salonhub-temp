# review-listing Specification

## Purpose

Defines how the owner and managers of a business read its reviews and find those still to be answered.

### Story

The "Reviews" card on the [home page of a business](../../business/business-home/spec.md) shows how many reviews wait for a reply. The page behind it lists the reviews, the newest first, under the rating of the business. A filter leaves only those without a reply.

Each review is [answered](../review-replies/spec.md) right there.

Related parts:

- [Review creation](../reviews/spec.md)
- [Review moderation](../review-moderation/spec.md)

### Technical details

Address: `/en/businesses/<id>/reviews` and `/ua/biznesy/<id>/vidhuky`.

Each review shows:

- `Rating and text`: as the client wrote them.
- `Author`: first and last name, or "Deleted user".
- `Written`: date of the review.
- `Visit`: date, procedure and employee.
- `Reply`: the text and its date, or the form to write it.
- `Hidden`: a mark when an admin hid the review; the reason is not shown.

## Requirements

### Requirement: Reviews of a business for its managers
The system SHALL give the `OWNER` and `MANAGER` the reviews of their business, newest first, with pagination, optionally only the published ones without a reply, and the number of those. Contacts of authors and moderation reasons MUST NOT be returned.

#### Scenario: Without reply
- **WHEN** a business has three reviews, one of them answered, and the filter is used
- **THEN** the other two are returned and the number is 2

#### Scenario: Employee
- **WHEN** an `EMPLOYEE` requests the reviews
- **THEN** the response is 403

#### Scenario: Another business
- **WHEN** a person who does not work in the business requests them
- **THEN** the response is 404

### Requirement: Reviews page
The web app SHALL show the owner and managers a page with the rating, the number of reviews, the reviews and the filter "Without reply". It MUST NOT be indexed by search engines.

#### Scenario: No reviews
- **WHEN** the business has none
- **THEN** the page says that no client has left a review yet

#### Scenario: All answered
- **WHEN** the filter is used and every review has a reply
- **THEN** the page says that there is nothing to answer

#### Scenario: Hidden review
- **WHEN** an admin has hidden a review
- **THEN** it is marked as hidden and cannot be answered

#### Scenario: Employee opens the page
- **WHEN** an `EMPLOYEE` opens its address
- **THEN** the page says that they have no access
