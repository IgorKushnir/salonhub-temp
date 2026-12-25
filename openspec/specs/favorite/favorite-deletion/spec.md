# favorite-deletion Specification

## Purpose

Defines how a user removes a saved business.

### Story

Users can remove a business from their favorites at any time.

Related parts:

- [Saving favorites](../favorites/spec.md)

### Technical details

- `Delete`: Removes the pair; removing a missing favorite succeeds with no change.

## Requirements

### Requirement: Remove favorite
The system SHALL let the owning user remove a favorite, and removing one that does not exist MUST succeed without error.

#### Scenario: Remove
- **WHEN** a user removes a favorite
- **THEN** it no longer appears in the list

#### Scenario: Remove missing
- **WHEN** a user removes a business that is not a favorite
- **THEN** the request succeeds
