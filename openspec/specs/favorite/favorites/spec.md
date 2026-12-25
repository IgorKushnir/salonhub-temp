# favorites Specification

## Purpose

Lets users save businesses they like.

### Story

A signed-in user taps the heart on a business to save it. Saving twice has no extra effect.

Related parts:

- [Favorites list](../favorite-listing/spec.md)
- [Removing favorites](../favorite-deletion/spec.md)

### Technical details

- `user_id / business_id`: Unique pair.
- `created_at`: When it was saved.

## Requirements

### Requirement: Favorite contract
The system SHALL store a favorite as a pair of user and business with a creation time, and each pair MUST be unique. Only a `PUBLISHED` business MAY be favorited.

#### Scenario: Add twice
- **WHEN** a user favorites the same business twice
- **THEN** one favorite exists and the second call succeeds without change

#### Scenario: Draft business
- **WHEN** a user favorites a `DRAFT` business
- **THEN** it is rejected
