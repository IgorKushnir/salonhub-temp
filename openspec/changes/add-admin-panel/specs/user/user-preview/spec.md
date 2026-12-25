# Spec Delta

## ADDED Requirements

### Requirement: Admin mark in the own profile
The system SHALL tell a signed-in user in their private view whether they are an admin, and MUST NOT include this in the public view.

#### Scenario: Admin
- **WHEN** an admin requests their profile
- **THEN** `is_admin` is true

#### Scenario: Seen by others
- **WHEN** an admin has written a review and it is shown publicly
- **THEN** nothing tells that its author is an admin
