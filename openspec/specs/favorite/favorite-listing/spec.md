# favorite-listing Specification

## Purpose

Defines how users see their saved businesses.

### Story

Users open their list of favorites, newest first. A business that is no longer published disappears from the list and returns when it is published again.

Related parts:

- [Saving favorites](../favorites/spec.md)

### Technical details

- `order`: Newest first.
- `visibility`: Only published businesses; only the owner of the list can read it.

## Requirements

### Requirement: Listing favorites
The system SHALL list a user's favorites newest first, hide favorites of businesses that are no longer published without deleting them, and let only the owning user read them.

#### Scenario: Business hidden
- **WHEN** a favorited business becomes `HIDDEN`
- **THEN** it disappears from the user's list and returns when republished

#### Scenario: Another user
- **WHEN** user B requests user A's favorites
- **THEN** the request is forbidden
