# review-moderation Specification

## Purpose

Defines how admins hide inappropriate reviews.

### Story

An admin can hide a review that breaks the rules, with a reason. Hidden reviews disappear from public pages and from the rating.

Related parts:

- [Review creation](../reviews/spec.md)
- [Rating aggregates](../review-ratings/spec.md)

### Technical details

- `status`: `PUBLISHED`↔`HIDDEN`.
- `reason`: Required when hiding.

## Requirements

### Requirement: Moderation visibility
The system SHALL show only `PUBLISHED` reviews publicly. Admins MAY hide a review with a reason.

#### Scenario: Hidden review
- **WHEN** an admin hides a review
- **THEN** it disappears from public lists and aggregates

#### Scenario: Hide without reason
- **WHEN** an admin hides a review without a reason
- **THEN** validation fails
