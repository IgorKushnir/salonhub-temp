# Spec Delta

## Purpose

Lets users save businesses they like so they can find them again quickly.

## ADDED Requirements

### Requirement: Favorite contract
The system SHALL store a favorite as a pair of user and business with a creation time. Each pair MUST be unique.

#### Scenario: Add twice
- **WHEN** a user favorites the same business twice
- **THEN** one favorite exists and the second call succeeds without change

### Requirement: Only published businesses
The system SHALL accept a favorite only for a `PUBLISHED` business and MUST hide favorites of businesses that are no longer published without deleting them.

#### Scenario: Business hidden
- **WHEN** a favorited business becomes `HIDDEN`
- **THEN** it disappears from the user's list and returns when republished

### Requirement: Listing and removal
The system SHALL list a user's favorites newest first and let the user remove any of them. Only the owning user MAY read or change their favorites.

#### Scenario: Another user
- **WHEN** user B requests user A's favorites
- **THEN** the request is forbidden
