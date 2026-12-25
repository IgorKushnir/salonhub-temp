# review-ratings Specification

## Purpose

Defines how a business rating is calculated from reviews.

### Story

Each business shows an average rating and the number of reviews. They change whenever a review is added, hidden or restored.

Related parts:

- [Review creation](../reviews/spec.md)
- [Review moderation](../review-moderation/spec.md)
- [Business details](../../business/business-preview/spec.md)

### Technical details

- `rating_avg`: Average of published ratings, one decimal.
- `reviews_count`: Number of published reviews.
- `Consistency`: Updated in the same transaction as the review change.

## Requirements

### Requirement: Aggregates
The system SHALL keep the business `rating_avg` and `reviews_count` in step with `PUBLISHED` reviews whenever one is created, hidden or restored.

#### Scenario: New review
- **WHEN** a 5-star review is added to a business with one 3-star review
- **THEN** `rating_avg` is 4.0 and `reviews_count` is 2
