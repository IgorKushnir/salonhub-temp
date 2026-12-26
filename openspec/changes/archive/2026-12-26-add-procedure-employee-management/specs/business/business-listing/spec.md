# Spec Delta

## ADDED Requirements

### Requirement: Businesses the user works in
The system SHALL give a signed-in user a separate list of the businesses where they are an active `MANAGER` or `EMPLOYEE`, with their role in each. Deleted businesses MUST NOT appear in it.

#### Scenario: Accepted invite
- **WHEN** a user accepts an invite as a manager
- **THEN** the business is in this list with the role `MANAGER`, and not in the list of their own businesses

#### Scenario: Switched off
- **WHEN** the employee record of the user becomes inactive
- **THEN** the business is no longer in the list

### Requirement: Section for businesses the user works in
The web app SHALL show these businesses in a section of their own on the page with the user's businesses, with the role of the user, and link each to its home page. Without such businesses the section MUST NOT be shown.

#### Scenario: Only an employee
- **WHEN** a user who owns no business but works in one opens the page
- **THEN** the business is shown, and creating an own one is still offered
