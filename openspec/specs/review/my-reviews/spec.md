# my-reviews Specification

## Purpose

Defines how users see the reviews they wrote.

### Story

Users open the list of their reviews, newest first, with the visit and the reply of the business.

## Requirements

### Requirement: Listing own reviews
The system SHALL list to a user the reviews written with their account, newest first and with pagination, hidden ones marked as not published. Moderation reasons MUST NOT be returned.

#### Scenario: Hidden review
- **WHEN** an admin has hidden a review of the user
- **THEN** the user sees it marked as not published, without the reason

#### Scenario: Business not public
- **WHEN** the reviewed business is not `PUBLISHED`
- **THEN** the review is listed without a link to the business
