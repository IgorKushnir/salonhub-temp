# review-replies Specification

## Purpose

Defines how a business answers a review.

### Story

The owner or a manager can publicly answer a review once. The answer can be edited at any time, and deleted during the first 30 days.

Related parts:

- [Review creation](../reviews/spec.md)
- [Reviews page of a business](../review-listing/spec.md)

### Technical details

- `reply_text`: Up to 2000 characters.
- `replied_at`: Set when the reply is first posted.
- `Who`: `OWNER` or `MANAGER`.

## Requirements

### Requirement: Business reply
The system SHALL let the `OWNER` or a `MANAGER` of the reviewed business post one reply per published review, stored with the time it was first posted, and edit it at any time. The reply appears on the public page at once.

#### Scenario: Reply
- **WHEN** a manager replies
- **THEN** `reply_text` and `replied_at` are set

#### Scenario: Edit
- **WHEN** the manager changes the reply
- **THEN** the new text is shown and `replied_at` stays

#### Scenario: Employee replies
- **WHEN** an `EMPLOYEE` replies
- **THEN** the request is forbidden

#### Scenario: Review of another business
- **WHEN** a manager replies to a review of a business they do not manage
- **THEN** the response is 404 and nothing changes

#### Scenario: Empty or too long
- **WHEN** the text is empty or longer than 2000 characters
- **THEN** validation fails

#### Scenario: Hidden review
- **WHEN** somebody replies to a hidden review
- **THEN** the response is 409

### Requirement: Delete a reply
The system SHALL let the `OWNER` or a `MANAGER` delete a reply within 30 days of its first posting. A deleted reply MUST NOT be shown to anyone, and a new one can be posted.

#### Scenario: Recent reply
- **WHEN** a reply posted 3 days ago is deleted
- **THEN** the public page shows the review without a reply, and it counts as unanswered

#### Scenario: Old reply
- **WHEN** a reply first posted 31 days ago is deleted
- **THEN** the response is 409 with code `REPLY_NOT_DELETABLE`

#### Scenario: Deleted and posted again
- **WHEN** a new reply is posted after a deletion
- **THEN** it is shown, and the 30 days still count from the first posting

### Requirement: Reply on the reviews page
The web app SHALL let the owner and managers write, edit and delete a reply on the reviews page. Deleting MUST ask for confirmation and is offered only while it is allowed.

#### Scenario: Save fails
- **WHEN** the reply cannot be saved
- **THEN** an error is shown and the typed text is kept

#### Scenario: Old reply
- **WHEN** the reply is older than 30 days
- **THEN** only editing is offered
