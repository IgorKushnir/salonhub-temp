# review-replies Specification

## Purpose

Defines how a business answers a review.

### Story

The owner or a manager can publicly answer a review once. The answer can be edited later.

Related parts:

- [Review creation](../reviews/spec.md)

### Technical details

- `reply_text`: Up to 2000 characters.
- `replied_at`: Set when the reply is first posted.
- `Who`: `OWNER` or `MANAGER`.

## Requirements

### Requirement: Business reply
The system SHALL let the business owner or a manager post one reply per review, stored with its time. The reply MUST be editable but not deletable by the business after 30 days.

#### Scenario: Reply
- **WHEN** a manager replies
- **THEN** `reply_text` and `replied_at` are set

#### Scenario: Employee replies
- **WHEN** an `EMPLOYEE` replies
- **THEN** the request is forbidden
